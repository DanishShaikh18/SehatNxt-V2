import asyncio
import os
from sqlalchemy.ext.asyncio import create_async_engine
from dotenv import load_dotenv

load_dotenv()
db_url = os.getenv("DATABASE_URL")

async def main():
    engine = create_async_engine(db_url)
    async with engine.connect() as conn:
        # Check clinics
        res = await conn.execute("SELECT * FROM clinics")
        clinics = res.fetchall()
        print("CLINICS IN DB:")
        for row in clinics:
            print(dict(row._mapping))
            
        # Check users
        res = await conn.execute("SELECT * FROM users")
        users = res.fetchall()
        print("\nUSERS IN DB:")
        for row in users:
            print(dict(row._mapping))

asyncio.run(main())
