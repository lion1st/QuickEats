# QuickEats Delivery

## Run

1. `npm install`
2. `npm start`
3. Open [http://localhost:3001](http://localhost:3001)

## Default Admin

- Email: `admin@quickeats.com`
- Password: `1234`

## Connected Flow

- Public menu loads from `GET /api/foods`
- Admin login/signup use backend auth
- Admin menu create/update/delete use backend food endpoints
- Checkout saves orders to SQLite through `POST /api/orders`
- Backend sends the order notification email after saving the order
- Tracking reads live order status from `GET /api/orders/:orderReference`
- Admin order updates change customer tracking progress
# QuictEats
