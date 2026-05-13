@echo off
echo 🚀 Setting up MongoDB Atlas for your Delivery App
echo.
echo Step 1: Go to https://www.mongodb.com/cloud/atlas
echo Step 2: Sign up for a free account
echo Step 3: Create a new project called "delivery"
echo Step 4: Create a free cluster (M0 Sandbox)
echo Step 5: Click "Connect" → "Drivers"
echo Step 6: Copy the connection string
echo.
echo Step 7: Update your email.env file with the connection string
echo Replace the MONGO_URI line with your Atlas connection string
echo.
echo Example:
echo MONGO_URI=mongodb+srv://yourusername:yourpassword@cluster0.xxxxx.mongodb.net/delivery?retryWrites=true&w=majority
echo.
echo Step 8: Run: npm start
echo.
pause