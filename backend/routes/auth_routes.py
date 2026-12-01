from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
import hashlib
from ..database.connection import get_db
from ..database.models import User

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    role: str = "passenger" # passenger, driver, admin

class LoginRequest(BaseModel):
    username: str
    password: str

def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode('utf-8')).hexdigest()

@router.post("/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter((User.username == req.username) | (User.email == req.email)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or Email already registered.")
    user = User(
        username=req.username,
        email=req.email,
        hashed_password=hash_pw(req.password),
        role=req.role
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "success": True,
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role
        },
        "token": f"jwt-token-{user.username}-{user.role}"
    }

@router.post("/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    pw_hash = hash_pw(req.password)
    user = db.query(User).filter(User.username == req.username, User.hashed_password == pw_hash).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    return {
        "success": True,
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role
        },
        "token": f"jwt-token-{user.username}-{user.role}"
    }
