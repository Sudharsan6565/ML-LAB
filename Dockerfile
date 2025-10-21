FROM python:3.11-slim
WORKDIR /app

# System deps first (ffmpeg for Whisper)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ffmpeg && \
    rm -rf /var/lib/apt/lists/*

# Python deps
COPY requirements.txt .
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

# App code
COPY app ./app
COPY dashboard ./dashboard
# If you are NOT bind-mounting models in docker-compose, uncomment the next line:
# COPY models ./models

EXPOSE 8000
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000","--workers","1"]
