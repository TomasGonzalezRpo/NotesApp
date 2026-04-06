# main.py - Aplicación principal FastAPI
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

import models
import schemas
import auth
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="NotesApp API",
    description="API REST para gestión de notas con autenticación JWT",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/auth/register", response_model=schemas.UserResponse, status_code=201)
def register(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    """Registra un nuevo usuario verificando que username y email no existan."""
    if db.query(models.User).filter(models.User.username == user_data.username).first():
        raise HTTPException(
            status_code=400, detail="El nombre de usuario ya existe")
    if db.query(models.User).filter(models.User.email == user_data.email).first():
        raise HTTPException(
            status_code=400, detail="El email ya está registrado")

    new_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=auth.hash_password(user_data.password)
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@app.post("/auth/login", response_model=schemas.Token)
def login(credentials: schemas.LoginRequest, db: Session = Depends(get_db)):
    """Valida credenciales y retorna un token JWT."""
    user = db.query(models.User).filter(
        models.User.username == credentials.username).first()

    if not user or not auth.verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas"
        )

    access_token = auth.create_access_token(data={"sub": user.username})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }


@app.get("/notes", response_model=List[schemas.NoteResponse])
def get_notes(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Retorna todas las notas del usuario autenticado."""
    return db.query(models.Note).filter(models.Note.owner_id == current_user.id).all()


@app.post("/notes", response_model=schemas.NoteResponse, status_code=201)
def create_note(
    note_data: schemas.NoteCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Crea una nueva nota para el usuario autenticado."""
    new_note = models.Note(
        title=note_data.title,
        content=note_data.content,
        owner_id=current_user.id
    )
    db.add(new_note)
    db.commit()
    db.refresh(new_note)
    return new_note


@app.put("/notes/{note_id}", response_model=schemas.NoteResponse)
def update_note(
    note_id: int,
    note_data: schemas.NoteUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Actualiza una nota. Solo el dueño puede modificarla."""
    note = db.query(models.Note).filter(
        models.Note.id == note_id,
        models.Note.owner_id == current_user.id
    ).first()

    if not note:
        raise HTTPException(status_code=404, detail="Nota no encontrada")

    if note_data.title is not None:
        note.title = note_data.title
    if note_data.content is not None:
        note.content = note_data.content

    db.commit()
    db.refresh(note)
    return note


@app.delete("/notes/{note_id}", status_code=204)
def delete_note(
    note_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Elimina una nota. Solo el dueño puede borrarla."""
    note = db.query(models.Note).filter(
        models.Note.id == note_id,
        models.Note.owner_id == current_user.id
    ).first()

    if not note:
        raise HTTPException(status_code=404, detail="Nota no encontrada")

    db.delete(note)
    db.commit()
    return None


@app.post("/notes/sync", response_model=List[schemas.NoteResponse])
def sync_notes(
    notes: List[schemas.NoteCreate],
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Recibe notas creadas offline y las persiste en el servidor."""
    saved = []
    for note_data in notes:
        new_note = models.Note(
            title=note_data.title,
            content=note_data.content,
            owner_id=current_user.id,
            is_synced=True
        )
        db.add(new_note)
        db.flush()
        saved.append(new_note)

    db.commit()
    for note in saved:
        db.refresh(note)
    return saved


@app.get("/")
def root():
    return {"status": "ok", "message": "NotesApp API funcionando correctamente"}
