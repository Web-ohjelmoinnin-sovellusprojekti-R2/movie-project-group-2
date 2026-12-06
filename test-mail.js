import 'dotenv/config';
import { EmailClient } from '@azure/communication-email';
import crypto from 'node:crypto';
// dotenv.config({ path: '../.env' });

const connectionString = process.env.ACS_CONNECTION_STRING;
const client = new EmailClient(connectionString);

async function main() {
    const testinumero = crypto.randomInt(100000,999999);
    console.log(testinumero);
    console.log(testinumero);
    console.log(testinumero);


    // const emailMessage = {
    //     senderAddress: "DoNotReply@c30235fb-9ea1-498a-98d1-deb1670aa113.azurecomm.net",
    //     content: {
    //         subject: "hieno testi",
    //         plainText: "testataan ominaisuuksia.",
    //         html: `
	// 		<html>
	// 			<body>
	// 				<h1>
	// 					Tässä on koodis.
	// 				</h1>
	// 			</body>
	// 		</html>`,
    //     },
    //     recipients: {
    //         to: [{ address: "pauluselian@gmail.com" }],
    //     },
        
    // };

    // const poller = await client.beginSend(emailMessage);
    // const result = await poller.pollUntilDone();

    return;
}

main();