import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.database.session import Base, SessionLocal, engine
from app.models.models import Startup, Contact, User
from app.services.seed_service import seed_initial_data


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
        startups_count = db.query(Startup).count()
        contacts_count = db.query(Contact).count()
        users_count = db.query(User).count()
        print(
            f"Seed complete: {startups_count} startups, {contacts_count} contacts, {users_count} user(s)."
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
