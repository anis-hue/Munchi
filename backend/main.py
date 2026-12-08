import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import admin, deals, users, verification

load_dotenv()

app = FastAPI(title="Munchi API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(deals.router, prefix="/deals", tags=["Deals"])
app.include_router(users.router, prefix="/users", tags=["Users"])
app.include_router(verification.router, prefix="/verification", tags=["Student verification"])
app.include_router(admin.router, prefix="/admin", tags=["Admin"])


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Munchi Backend"}