from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Header
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from typing import List, Optional
from datetime import datetime, timedelta
from bson import ObjectId

# Import models and auth
from models import (
    UserCreate, UserLogin, UserResponse, UserInDB, TokenResponse,
    PropertyCreate, PropertyUpdate, PropertyResponse, PropertyInDB,
    PlanResponse, PlanInDB,
    SubscriptionResponse, SubscriptionInDB,
    PaymentTransactionInDB, PaymentTransactionResponse,
    SettingsResponse, SettingsInDB, SettingsBase,
    CheckoutRequest
)
from auth import (
    hash_password, verify_password, create_access_token,
    get_current_user_id, get_current_admin_user_id
)

# Stripe Integration
from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse,
    CheckoutSessionRequest
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Stripe configuration
STRIPE_API_KEY = os.getenv("STRIPE_API_KEY")

# Create the main app
app = FastAPI(title="InmueblesPro API")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Helper functions
def serialize_doc(doc):
    """Convert MongoDB document to JSON-serializable format"""
    if doc is None:
        return None
    doc["_id"] = str(doc["_id"])
    return doc

def serialize_docs(docs):
    """Convert list of MongoDB documents to JSON-serializable format"""
    return [serialize_doc(doc) for doc in docs]

async def check_user_has_active_subscription(user_id: str) -> bool:
    """Check if user has an active subscription"""
    subscription = await db.subscriptions.find_one({
        "user_id": user_id,
        "estado": "activa",
        "fecha_fin": {"$gte": datetime.utcnow()}
    })
    return subscription is not None

# ==================== AUTH ENDPOINTS ====================
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    """Register a new user"""
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="El email ya está registrado")
    
    # Create user
    user_dict = user_data.model_dump(exclude={"password"})
    user_dict["password_hash"] = hash_password(user_data.password)
    user_dict["fecha_registro"] = datetime.utcnow()
    user_dict["activo"] = True
    
    result = await db.users.insert_one(user_dict)
    user_dict["_id"] = str(result.inserted_id)
    
    # Create token
    token = create_access_token({"sub": user_dict["_id"], "tipo": user_dict["tipo"]})
    
    # Check subscription
    has_subscription = await check_user_has_active_subscription(user_dict["_id"])
    
    user_response = UserResponse(
        _id=user_dict["_id"],
        email=user_dict["email"],
        nombre=user_dict["nombre"],
        telefono=user_dict.get("telefono"),
        tipo=user_dict["tipo"],
        fecha_registro=user_dict["fecha_registro"],
        tiene_suscripcion_activa=has_subscription
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    """Login user"""
    # Find user
    user = await db.users.find_one({"email": credentials.email})
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    # Verify password
    if not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    # Check if user is active
    if not user.get("activo", True):
        raise HTTPException(status_code=403, detail="Usuario suspendido")
    
    # Create token
    user_id = str(user["_id"])
    token = create_access_token({"sub": user_id, "tipo": user["tipo"]})
    
    # Check subscription
    has_subscription = await check_user_has_active_subscription(user_id)
    
    user_response = UserResponse(
        _id=user_id,
        email=user["email"],
        nombre=user["nombre"],
        telefono=user.get("telefono"),
        tipo=user["tipo"],
        fecha_registro=user["fecha_registro"],
        tiene_suscripcion_activa=has_subscription
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_current_user(user_id: str = Depends(get_current_user_id)):
    """Get current user info"""
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    has_subscription = await check_user_has_active_subscription(user_id)
    
    return UserResponse(
        _id=str(user["_id"]),
        email=user["email"],
        nombre=user["nombre"],
        telefono=user.get("telefono"),
        tipo=user["tipo"],
        fecha_registro=user["fecha_registro"],
        tiene_suscripcion_activa=has_subscription
    )

# ==================== PROPERTIES ENDPOINTS ====================
@api_router.get("/properties", response_model=List[PropertyResponse])
async def get_properties(
    tipo: Optional[str] = None,
    tipo_inmueble: Optional[str] = None,
    precio_min: Optional[float] = None,
    precio_max: Optional[float] = None,
    skip: int = 0,
    limit: int = 50
):
    """Get all approved properties with filters"""
    query = {"estado": "aprobado"}
    
    if tipo:
        query["tipo"] = tipo
    if tipo_inmueble:
        query["tipo_inmueble"] = tipo_inmueble
    if precio_min is not None:
        query["precio"] = {"$gte": precio_min}
    if precio_max is not None:
        query.setdefault("precio", {})["$lte"] = precio_max
    
    properties = await db.properties.find(query).sort("fecha_publicacion", -1).skip(skip).limit(limit).to_list(limit)
    return [PropertyResponse(**serialize_doc(prop)) for prop in properties]

@api_router.get("/properties/{property_id}", response_model=PropertyResponse)
async def get_property(property_id: str):
    """Get property by ID and increment visits"""
    if not ObjectId.is_valid(property_id):
        raise HTTPException(status_code=400, detail="ID de propiedad inválido")
    
    # Increment visits
    await db.properties.update_one(
        {"_id": ObjectId(property_id)},
        {"$inc": {"visitas": 1}}
    )
    
    property = await db.properties.find_one({"_id": ObjectId(property_id)})
    if not property:
        raise HTTPException(status_code=404, detail="Propiedad no encontrada")
    
    return PropertyResponse(**serialize_doc(property))

@api_router.post("/properties", response_model=PropertyResponse)
async def create_property(
    property_data: PropertyCreate,
    user_id: str = Depends(get_current_user_id)
):
    """Create a new property (requires active subscription)"""
    # Check if user has active subscription
    has_subscription = await check_user_has_active_subscription(user_id)
    if not has_subscription:
        raise HTTPException(
            status_code=403,
            detail="Necesitas una suscripción activa para publicar propiedades"
        )
    
    # Create property
    property_dict = property_data.model_dump()
    property_dict["user_id"] = user_id
    property_dict["fecha_publicacion"] = datetime.utcnow()
    property_dict["estado"] = "aprobado"
    property_dict["destacado"] = False
    property_dict["visitas"] = 0
    
    result = await db.properties.insert_one(property_dict)
    property_dict["_id"] = str(result.inserted_id)
    
    return PropertyResponse(**property_dict)

@api_router.put("/properties/{property_id}", response_model=PropertyResponse)
async def update_property(
    property_id: str,
    property_data: PropertyUpdate,
    user_id: str = Depends(get_current_user_id)
):
    """Update a property (only owner can update)"""
    if not ObjectId.is_valid(property_id):
        raise HTTPException(status_code=400, detail="ID de propiedad inválido")
    
    # Check if property exists and user is owner
    property = await db.properties.find_one({"_id": ObjectId(property_id)})
    if not property:
        raise HTTPException(status_code=404, detail="Propiedad no encontrada")
    
    if property["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="No tienes permiso para editar esta propiedad")
    
    # Update property
    update_data = {k: v for k, v in property_data.model_dump(exclude_unset=True).items() if v is not None}
    if update_data:
        await db.properties.update_one(
            {"_id": ObjectId(property_id)},
            {"$set": update_data}
        )
    
    updated_property = await db.properties.find_one({"_id": ObjectId(property_id)})
    return PropertyResponse(**serialize_doc(updated_property))

@api_router.delete("/properties/{property_id}")
async def delete_property(
    property_id: str,
    user_id: str = Depends(get_current_user_id)
):
    """Delete a property (only owner can delete)"""
    if not ObjectId.is_valid(property_id):
        raise HTTPException(status_code=400, detail="ID de propiedad inválido")
    
    # Check if property exists and user is owner
    property = await db.properties.find_one({"_id": ObjectId(property_id)})
    if not property:
        raise HTTPException(status_code=404, detail="Propiedad no encontrada")
    
    if property["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="No tienes permiso para eliminar esta propiedad")
    
    await db.properties.delete_one({"_id": ObjectId(property_id)})
    return {"message": "Propiedad eliminada exitosamente"}

@api_router.get("/properties/my/list", response_model=List[PropertyResponse])
async def get_my_properties(user_id: str = Depends(get_current_user_id)):
    """Get current user's properties"""
    properties = await db.properties.find({"user_id": user_id}).sort("fecha_publicacion", -1).to_list(100)
    return [PropertyResponse(**serialize_doc(prop)) for prop in properties]

# ==================== PLANS ENDPOINTS ====================
@api_router.get("/plans", response_model=List[PlanResponse])
async def get_plans():
    """Get all active subscription plans"""
    plans = await db.plans.find({"activo": True}).to_list(10)
    return [PlanResponse(**serialize_doc(plan)) for plan in plans]

# ==================== SUBSCRIPTIONS & PAYMENTS ENDPOINTS ====================
@api_router.post("/subscriptions/create-checkout", response_model=CheckoutSessionResponse)
async def create_checkout_session(
    checkout_data: CheckoutRequest,
    request: Request,
    user_id: str = Depends(get_current_user_id)
):
    """Create Stripe checkout session for subscription"""
    # Get plan
    if not ObjectId.is_valid(checkout_data.plan_id):
        raise HTTPException(status_code=400, detail="ID de plan inválido")
    
    plan = await db.plans.find_one({"_id": ObjectId(checkout_data.plan_id)})
    if not plan:
        raise HTTPException(status_code=404, detail="Plan no encontrado")
    
    # Initialize Stripe
    host_url = checkout_data.origin_url
    webhook_url = f"{host_url}/api/webhooks/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    success_url = f"{host_url}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{host_url}/subscription/cancel"
    
    checkout_request = CheckoutSessionRequest(
        amount=float(plan["precio"]),
        currency="mxn",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user_id,
            "plan_id": str(plan["_id"]),
            "plan_nombre": plan["nombre"],
            "duracion_dias": str(plan["duracion_dias"])
        }
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    transaction = PaymentTransactionInDB(
        user_id=user_id,
        session_id=session.session_id,
        monto=float(plan["precio"]),
        moneda="mxn",
        metadata=checkout_request.metadata,
        payment_status="iniciado",
        fecha=datetime.utcnow()
    )
    
    await db.payment_transactions.insert_one(transaction.model_dump())
    
    return session

@api_router.get("/subscriptions/checkout-status/{session_id}")
async def get_checkout_status(
    session_id: str,
    user_id: str = Depends(get_current_user_id)
):
    """Get checkout session status and process subscription if paid"""
    # Find transaction
    transaction = await db.payment_transactions.find_one({"session_id": session_id})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transacción no encontrada")
    
    # Check if already processed
    if transaction["payment_status"] == "exitoso":
        return {
            "status": "complete",
            "payment_status": "paid",
            "message": "Suscripción ya procesada"
        }
    
    # Check status with Stripe
    host_url = os.getenv("EXPO_PACKAGER_PROXY_URL", "http://localhost:3000")
    webhook_url = f"{host_url}/api/webhooks/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    checkout_status = await stripe_checkout.get_checkout_status(session_id)
    
    # Update transaction status
    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {
            "payment_status": "exitoso" if checkout_status.payment_status == "paid" else transaction["payment_status"]
        }}
    )
    
    # If paid, create subscription
    if checkout_status.payment_status == "paid" and transaction["payment_status"] != "exitoso":
        metadata = transaction.get("metadata", {})
        plan_id = metadata.get("plan_id")
        duracion_dias = int(metadata.get("duracion_dias", 30))
        
        # Create subscription
        fecha_inicio = datetime.utcnow()
        fecha_fin = fecha_inicio + timedelta(days=duracion_dias)
        
        subscription = SubscriptionInDB(
            user_id=user_id,
            plan_id=plan_id,
            stripe_subscription_id=session_id,
            fecha_inicio=fecha_inicio,
            fecha_fin=fecha_fin,
            estado="activa"
        )
        
        await db.subscriptions.insert_one(subscription.model_dump())
        
        # Update transaction
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": "exitoso"}}
        )
    
    return {
        "status": checkout_status.status,
        "payment_status": checkout_status.payment_status,
        "amount_total": checkout_status.amount_total,
        "currency": checkout_status.currency
    }

@api_router.get("/subscriptions/status")
async def get_subscription_status(user_id: str = Depends(get_current_user_id)):
    """Get user's current subscription status"""
    subscription = await db.subscriptions.find_one({
        "user_id": user_id,
        "estado": "activa",
        "fecha_fin": {"$gte": datetime.utcnow()}
    })
    
    if not subscription:
        return {
            "tiene_suscripcion": False,
            "mensaje": "No tienes una suscripción activa"
        }
    
    # Get plan details
    plan = await db.plans.find_one({"_id": ObjectId(subscription["plan_id"])})
    
    return {
        "tiene_suscripcion": True,
        "suscripcion": SubscriptionResponse(**serialize_doc(subscription)),
        "plan": PlanResponse(**serialize_doc(plan)) if plan else None
    }

@api_router.post("/webhooks/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhooks"""
    try:
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        
        host_url = str(request.base_url)
        webhook_url = f"{host_url}api/webhooks/stripe"
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        logger.info(f"Webhook received: {webhook_response.event_type}")
        
        return {"status": "success"}
    except Exception as e:
        logger.error(f"Webhook error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

# ==================== ADMIN ENDPOINTS ====================
@api_router.get("/admin/users", response_model=List[UserResponse])
async def admin_get_users(admin_id: str = Depends(get_current_admin_user_id)):
    """Admin: Get all users"""
    users = await db.users.find().to_list(1000)
    user_responses = []
    for user in users:
        has_subscription = await check_user_has_active_subscription(str(user["_id"]))
        user_responses.append(UserResponse(
            _id=str(user["_id"]),
            email=user["email"],
            nombre=user["nombre"],
            telefono=user.get("telefono"),
            tipo=user["tipo"],
            fecha_registro=user["fecha_registro"],
            tiene_suscripcion_activa=has_subscription
        ))
    return user_responses

@api_router.put("/admin/users/{user_id}")
async def admin_update_user(
    user_id: str,
    activo: bool,
    admin_id: str = Depends(get_current_admin_user_id)
):
    """Admin: Activate/Suspend user"""
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail="ID de usuario inválido")
    
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"activo": activo}}
    )
    return {"message": "Usuario actualizado exitosamente"}

@api_router.get("/admin/properties", response_model=List[PropertyResponse])
async def admin_get_properties(admin_id: str = Depends(get_current_admin_user_id)):
    """Admin: Get all properties"""
    properties = await db.properties.find().sort("fecha_publicacion", -1).to_list(1000)
    return [PropertyResponse(**serialize_doc(prop)) for prop in properties]

@api_router.put("/admin/properties/{property_id}")
async def admin_update_property(
    property_id: str,
    estado: Optional[str] = None,
    destacado: Optional[bool] = None,
    admin_id: str = Depends(get_current_admin_user_id)
):
    """Admin: Update property status or highlight"""
    if not ObjectId.is_valid(property_id):
        raise HTTPException(status_code=400, detail="ID de propiedad inválido")
    
    update_data = {}
    if estado:
        update_data["estado"] = estado
    if destacado is not None:
        update_data["destacado"] = destacado
    
    if update_data:
        await db.properties.update_one(
            {"_id": ObjectId(property_id)},
            {"$set": update_data}
        )
    
    return {"message": "Propiedad actualizada exitosamente"}

@api_router.get("/admin/stats")
async def admin_get_stats(admin_id: str = Depends(get_current_admin_user_id)):
    """Admin: Get platform statistics"""
    total_users = await db.users.count_documents({})
    total_properties = await db.properties.count_documents({})
    active_subscriptions = await db.subscriptions.count_documents({
        "estado": "activa",
        "fecha_fin": {"$gte": datetime.utcnow()}
    })
    
    # Calculate total revenue
    payments = await db.payment_transactions.find({"payment_status": "exitoso"}).to_list(10000)
    total_revenue = sum([p["monto"] for p in payments])
    
    return {
        "total_usuarios": total_users,
        "total_propiedades": total_properties,
        "suscripciones_activas": active_subscriptions,
        "ingresos_totales": total_revenue
    }

@api_router.get("/admin/settings", response_model=SettingsResponse)
async def admin_get_settings(admin_id: str = Depends(get_current_admin_user_id)):
    """Admin: Get platform settings"""
    settings = await db.settings.find_one()
    if not settings:
        # Create default settings
        default_settings = SettingsInDB()
        result = await db.settings.insert_one(default_settings.model_dump())
        settings = await db.settings.find_one({"_id": result.inserted_id})
    
    return SettingsResponse(**serialize_doc(settings))

@api_router.put("/admin/settings")
async def admin_update_settings(
    settings_data: SettingsBase,
    admin_id: str = Depends(get_current_admin_user_id)
):
    """Admin: Update platform settings"""
    settings = await db.settings.find_one()
    
    if settings:
        await db.settings.update_one(
            {"_id": settings["_id"]},
            {"$set": settings_data.model_dump()}
        )
    else:
        await db.settings.insert_one(settings_data.model_dump())
    
    return {"message": "Configuración actualizada exitosamente"}

# ==================== ROOT ENDPOINT ====================
@api_router.get("/")
async def root():
    return {
        "message": "InmueblesPro API",
        "version": "1.0",
        "endpoints": {
            "auth": "/api/auth",
            "properties": "/api/properties",
            "plans": "/api/plans",
            "subscriptions": "/api/subscriptions",
            "admin": "/api/admin"
        }
    }

# Include router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event - Create default data
@app.on_event("startup")
async def startup_event():
    """Create default plans and admin user on startup"""
    # Create default plans if not exist
    plans_count = await db.plans.count_documents({})
    if plans_count == 0:
        default_plans = [
            PlanInDB(
                nombre="Plan Mensual",
                descripcion="Suscripción mensual para publicar propiedades",
                precio=299.00,
                duracion_dias=30,
                activo=True
            ).model_dump(),
            PlanInDB(
                nombre="Plan Anual",
                descripcion="Suscripción anual con descuento",
                precio=2990.00,
                duracion_dias=365,
                activo=True
            ).model_dump()
        ]
        await db.plans.insert_many(default_plans)
        logger.info("Default plans created")
    
    # Create default admin user if not exist
    admin_count = await db.users.count_documents({"tipo": "admin"})
    if admin_count == 0:
        admin_user = UserInDB(
            email="admin@inmueblespro.com",
            nombre="Administrador",
            telefono=None,
            tipo="admin",
            password_hash=hash_password("admin123"),
            fecha_registro=datetime.utcnow(),
            activo=True
        ).model_dump()
        await db.users.insert_one(admin_user)
        logger.info("Default admin user created: admin@inmueblespro.com / admin123")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
