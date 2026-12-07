import { logEvent } from 'firebase/analytics';
import toast from 'react-hot-toast';
import { analytics } from '../firebase';
import { API_URL } from './api';

export const processPayment = async (
  amount: number,
  token: string,
  planCredits: number,
  userInfo?: { name?: string | null; email?: string | null },
  couponCode?: string
): Promise<boolean> => {
  try {
    const orderRes = await fetch(`${API_URL}/api/payment/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        amount,
        credits: planCredits,
        type: 'credits',
        coupon_code: couponCode || '',
      }),
    });
    const orderData = await orderRes.json();

    if (!orderData.success) {
      console.error('Order creation failed', orderData.error);
      toast.error(orderData.error || 'Could not start checkout. Please try again.');
      return false;
    }

    return new Promise((resolve) => {
      const options = {
        key: orderData.key,
        amount: orderData.amount,
        currency: 'INR',
        name: 'Ikkish SaaS Vault',
        description: `Vault Credits (${planCredits.toLocaleString()})`,
        order_id: orderData.order_id,
        handler: async function (response: any) {
          const verifyRes = await fetch(`${API_URL}/api/payment/verify`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyData.success) {
            if (analytics) {
              logEvent(analytics, 'purchase', {
                transaction_id: response.razorpay_payment_id,
                value: amount,
                currency: 'INR',
                items: [
                  {
                    item_id: 'vault_credits',
                    item_name: `Vault Credits (${planCredits})`,
                    price: amount,
                    quantity: 1,
                  },
                ],
              });
            }
            resolve(true);
          } else {
            console.error('Signature verification failed');
            resolve(false);
          }
        },
        prefill: {
          name: userInfo?.name || 'Vault User',
          email: userInfo?.email || 'user@tools.ikkish.in',
        },
        theme: {
          color: '#0f172a',
        },
        modal: {
          ondismiss: function () {
            resolve(false);
          },
        },
      };

      // @ts-ignore (Razorpay is injected globally via index.html)
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function () {
        console.error('Payment failed from UI');
        resolve(false);
      });
      rzp.open();
    });
  } catch (error) {
    console.error('Payment error', error);
    return false;
  }
};
