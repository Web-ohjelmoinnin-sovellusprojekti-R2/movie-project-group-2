import React from 'react'
import axios from "axios";
import { Routes, Route } from 'react-router'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next';
import "./TwoFA.css"
import { useEffect, useState } from "react";

export async default function TwoFA() {

  const { EmailClient } = require("@azure/communication-email");

  const connectionString = process.env.ACS_CONNECTION_STRING;
  const client = new EmailClient(connectionString);


    const emailMessage = {
        senderAddress: "DoNotReply@c30235fb-9ea1-498a-98d1-deb1670aa113.azurecomm.net",
        content: {
            subject: "Authentication code",
            plainText: "Hello! this is your authentication code: 0000.",
            html: `
			<html>
				<body>
					<h1>
						Hello world via email.
					</h1>
				</body>
			</html>`,
        },
        recipients: {
            to: [{ address: "<to_email>" }],
        },
        
    };

    const poller = await client.beginSend(emailMessage);
    const result = await poller.pollUntilDone();



  return (
    <div>2FA</div>
  )
}
