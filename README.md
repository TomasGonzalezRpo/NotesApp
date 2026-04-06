# NotesApp — Gestión de Notas con Persistencia, API REST y Autenticación

**Curso:** Línea de Enfasis 2 | **Unidad 1, Tarea 01 (25%)**  
**Estudiante:** Tomás González Restrepo | **Universidad Remington**

---

## Estructura del proyecto NotesApp/

proyecto/
├── .gitignore
├── README.md
├── backend/
│ ├── auth.py
│ ├── database.py
│ ├── main.py
│ ├── models.py
│ ├── requirements.txt
│ └── schemas.py
└── frontend/
├── .gitignore
├── app.json
├── expo-env.d.ts
├── index.ts
├── package.json
├── tsconfig.json
├── app/
│ ├── \_layout.tsx
│ ├── index.tsx
│ ├── auth/
│ │ ├── login.tsx
│ │ └── register.tsx
│ └── notes/
│ └── index.tsx
├── assets/
│ ├── adaptive-icon.png
│ ├── favicon.png
│ ├── icon.png
│ └── splash-icon.png
├── context/
│ └── AuthContext.tsx
└── services/
├── api.ts
├── localDb.ts
└── syncService.ts

---

## Configuración y ejecución

### Backend

**Requisitos:** Python 3.10+

````bashcd backend
python -m venv venv
source venv/Scripts/activate  # Windows
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000

Servidor: `http://localhost:8000`
Swagger: `http://localhost:8000/docs`

---

### Frontend

**Requisitos:** Node.js 18+
```bashcd frontend
npm install
npx expo start

Antes de iniciar, editar `services/api.ts` con la IP correcta:
```typescript// Emulador Android
export const BASE_URL = 'http://10.0.2.2:8000';// Dispositivo físico
export const BASE_URL = 'http://<IP-DE-TU-PC>:8000';

---

## Endpoints

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/auth/register` | No | Registro de usuario |
| POST | `/auth/login` | No | Login, retorna JWT |
| GET | `/notes` | Bearer | Listar notas |
| POST | `/notes` | Bearer | Crear nota |
| PUT | `/notes/{id}` | Bearer | Actualizar nota |
| DELETE | `/notes/{id}` | Bearer | Eliminar nota |
| POST | `/notes/sync` | Bearer | Sync offline en lote |

---

## Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Frontend | React Native + Expo (TypeScript) |
| Persistencia local | expo-sqlite |
| Backend | FastAPI (Python) |
| Base de datos | SQLite + SQLAlchemy |
| Autenticación | JWT + bcrypt |
| Cliente HTTP | Axios |
| Estado de red | @react-native-community/netinfo |
````
