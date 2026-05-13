@echo off
echo 🚀 MongoDB Atlas Setup Guide
echo ==============================
echo.
echo 1. Open: https://cloud.mongodb.com/
echo 2. Sign up/Login to MongoDB Atlas
echo 3. Click 'Create a New Project'
echo 4. Name it: delivery-app
echo 5. Click 'Create Project'
echo 6. Click 'Build a Cluster'
echo 7. Choose FREE tier (M0 Sandbox)
echo 8. Click 'Create Cluster' (takes 5-10 minutes)
echo.
echo 9. Once cluster is ready:
echo    - Click 'Connect'
echo    - Choose 'Connect your application'
echo    - Copy the connection string
echo.
echo 10. Update your email.env file:
echo     Replace MONGO_URI with your connection string
echo.
echo Example connection string:
echo mongodb+srv://yourusername:yourpassword@cluster0.xxxxx.mongodb.net/delivery?retryWrites=true^&w=majority
echo.
echo 11. Run: npm start
echo.
pause