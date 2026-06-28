@echo off
echo === ParkFlow Setup ===

echo Step 1: Creating PostgreSQL user and database...
psql -U postgres -c "CREATE USER parkflow_user WITH PASSWORD 'parkflow123';"
psql -U postgres -c "CREATE DATABASE parkflow OWNER parkflow_user;"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE parkflow TO parkflow_user;"

echo Step 2: Creating tables and seeding data...
psql -U parkflow_user -d parkflow -f backend/db-setup.sql

echo Step 3: Creating .env file...
echo DATABASE_URL=postgresql://parkflow_user:parkflow123@localhost:5432/parkflow > backend\.env
echo PORT=5000 >> backend\.env

echo Done! Now run: cd backend and npm run dev
pause
