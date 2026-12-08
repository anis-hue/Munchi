import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import deals, discovery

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
app.include_router(discovery.router, prefix="/discovery", tags=["Discovery"])


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Munchi Backend"}