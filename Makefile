.PHONY: all backend frontend fuseki install stop

# Paths
BACKEND_DIR = Backend
FRONTEND_DIR = frontend
FUSEKI_DIR = apache-jena-6.4.0/apache-jena-fuseki-6.4.0

# Start all services
all:
	@echo "Starting RiceLanka services..."
	@start "Fuseki Server" cmd /k "cd /d $(FUSEKI_DIR) && fuseki-server.bat"
	@start "Backend API" cmd /k "cd /d $(BACKEND_DIR) && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
	@start "Frontend" cmd /k "cd /d $(FRONTEND_DIR) && npm run dev"
	@echo "All services launched!"

# Start backend only
backend:
	cd $(BACKEND_DIR) && uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Start frontend only
frontend:
	cd $(FRONTEND_DIR) && npm run dev

# Start Fuseki only
fuseki:
	cd $(FUSEKI_DIR) && fuseki-server.bat

# Install dependencies
install:
	cd $(BACKEND_DIR) && uv sync
	cd $(FRONTEND_DIR) && npm install

