#!/bin/bash
set -e

echo "1. Pulling latest code..."
cd /home/ubuntu/SaasVault
git fetch origin
git reset --hard origin/main

echo "2. Syncing backend code (preserving server .env & credentials)..."
cp /home/ubuntu/SaasVault/backend/app.py /home/ubuntu/backend/app.py
cp /home/ubuntu/SaasVault/backend/database.py /home/ubuntu/backend/database.py
cp /home/ubuntu/SaasVault/backend/extensions.py /home/ubuntu/backend/extensions.py
cp /home/ubuntu/SaasVault/backend/requirements.txt /home/ubuntu/backend/requirements.txt
cp -r /home/ubuntu/SaasVault/backend/routes/* /home/ubuntu/backend/routes/
cp -r /home/ubuntu/SaasVault/backend/utils/* /home/ubuntu/backend/utils/
mkdir -p /home/ubuntu/backend/data
cp -r /home/ubuntu/SaasVault/backend/data/* /home/ubuntu/backend/data/

echo "3. Installing dependencies & restarting service..."
cd /home/ubuntu/backend
source venv/bin/activate
pip install -r requirements.txt

if systemctl list-unit-files | grep -q '^saasvault-backend.service'; then
    sudo systemctl restart saasvault-backend
else
    pkill -f 'gunicorn.*app:app' || pkill -f 'python3 app.py' || true
    nohup gunicorn --workers 2 --threads 4 --timeout 120 --bind 127.0.0.1:10001 app:app > backend.log 2>&1 </dev/null &
    sleep 2
fi

echo "Backend Deployment complete!"
