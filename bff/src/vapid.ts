// Prints a new key pair for phone notifications, ready for the .env file.
// Make one pair per server and keep it: phones are tied to it.
import webpush from 'web-push';

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}`);
