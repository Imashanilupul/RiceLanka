.PHONY: backend frontend fuseki install-backend install-frontend test

fuseki:
	cd apache-jena-6.4.0/apache-jena-fuseki-6.4.0 && fuseki-server.bat

backend:
	uv --directory Backend run uvicorn app.main:app --reload --port 8000

frontend:
	npm --prefix frontend run dev

install-backend:
	uv --directory Backend sync

install-frontend:
	npm --prefix frontend install

test:
	cd Backend && uv run pytest ../tests -v
