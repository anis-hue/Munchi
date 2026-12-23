import os
import sys
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

BACKEND_DIR = str(Path(__file__).resolve().parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from routers import admin, deals, discovery, redemptions, users, verification  # noqa: E402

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
app.include_router(users.router, prefix="/users", tags=["Users"])
app.include_router(verification.router, prefix="/verification", tags=["Student verification"])
app.include_router(admin.router, prefix="/admin", tags=["Admin"])
app.include_router(redemptions.router, prefix="/redemptions", tags=["Redemptions"])


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Munchi Backend"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)