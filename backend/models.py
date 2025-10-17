from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime
from bson import ObjectId

class PyObjectId(ObjectId):   
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid objectid")
        return ObjectId(v)

    @classmethod
    def __get_pydantic_json_schema__(cls, field_schema):
        field_schema.update(type="string")

# User Models
class UserBase(BaseModel):
    email: EmailStr
    nombre: str
    telefono: Optional[str] = None
    tipo: str = "usuario"  # usuario, admin

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    id: str = Field(alias="_id")
    fecha_registro: datetime
    tiene_suscripcion_activa: bool = False

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class UserInDB(UserBase):
    password_hash: str
    fecha_registro: datetime = Field(default_factory=datetime.utcnow)
    activo: bool = True

# Property Models
class PropertyBase(BaseModel):
    titulo: str
    tipo: str  # "renta" o "venta"
    tipo_inmueble: str  # "casa", "departamento", "negocio", "terreno"
    precio: float
    direccion: str
    coordenadas: Optional[dict] = None  # {"lat": 0, "lng": 0}
    descripcion: str
    imagenes_base64: List[str] = []  # Lista de imágenes en base64
    contacto_email: Optional[str] = None
    contacto_telefono: Optional[str] = None
    contacto_whatsapp: Optional[str] = None

class PropertyCreate(PropertyBase):
    pass

class PropertyUpdate(BaseModel):
    titulo: Optional[str] = None
    tipo: Optional[str] = None
    tipo_inmueble: Optional[str] = None
    precio: Optional[float] = None
    direccion: Optional[str] = None
    coordenadas: Optional[dict] = None
    descripcion: Optional[str] = None
    imagenes_base64: Optional[List[str]] = None
    contacto_email: Optional[str] = None
    contacto_telefono: Optional[str] = None
    contacto_whatsapp: Optional[str] = None

class PropertyResponse(PropertyBase):
    id: str = Field(alias="_id")
    user_id: str
    fecha_publicacion: datetime
    estado: str  # "pendiente", "aprobado", "rechazado"
    destacado: bool = False
    visitas: int = 0

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class PropertyInDB(PropertyBase):
    user_id: str
    fecha_publicacion: datetime = Field(default_factory=datetime.utcnow)
    estado: str = "aprobado"  # Por defecto aprobado
    destacado: bool = False
    visitas: int = 0

# Subscription Plans
class PlanBase(BaseModel):
    nombre: str  # "Mensual", "Anual"
    descripcion: str
    precio: float
    duracion_dias: int  # 30 para mensual, 365 para anual
    stripe_price_id: Optional[str] = None

class PlanResponse(PlanBase):
    id: str = Field(alias="_id")
    activo: bool = True

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class PlanInDB(PlanBase):
    activo: bool = True

# Subscription Models
class SubscriptionBase(BaseModel):
    user_id: str
    plan_id: str
    stripe_subscription_id: Optional[str] = None
    fecha_inicio: datetime
    fecha_fin: datetime
    estado: str  # "activa", "cancelada", "expirada"

class SubscriptionResponse(SubscriptionBase):
    id: str = Field(alias="_id")

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class SubscriptionInDB(SubscriptionBase):
    pass

# Payment Transaction Models
class PaymentTransactionBase(BaseModel):
    user_id: str
    session_id: str
    monto: float
    moneda: str = "mxn"
    metadata: Optional[dict] = None
    payment_status: str  # "iniciado", "exitoso", "fallido", "expirado"
    fecha: datetime = Field(default_factory=datetime.utcnow)

class PaymentTransactionResponse(PaymentTransactionBase):
    id: str = Field(alias="_id")

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class PaymentTransactionInDB(PaymentTransactionBase):
    pass

# Settings
class SettingsBase(BaseModel):
    google_maps_api_key: Optional[str] = None
    nombre_plataforma: str = "InmueblesPro"
    descripcion: str = "Plataforma de publicación de inmuebles"
    email_contacto: Optional[str] = None
    telefono_contacto: Optional[str] = None

class SettingsResponse(SettingsBase):
    id: str = Field(alias="_id")

    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

class SettingsInDB(SettingsBase):
    pass

# Token Response
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Checkout Request
class CheckoutRequest(BaseModel):
    plan_id: str
    origin_url: str
