# How the feedback form sends email

The form at `/feedback/` sends an email to our own Gmail mailbox. Readers need no account.

1. [`src/views/feedback.ts`](../src/views/feedback.ts) shows the form and posts it to `/api/feedback`.
2. Cloudflare Pages runs [`functions/api/feedback.ts`](../functions/api/feedback.ts) at that address. Every file in `functions/` becomes an address like this, with no other setup.
3. The function checks the fields, logs in to Gmail with [Nodemailer](https://nodemailer.com) and sends the message from the mailbox to itself. When the reader left an address, it is set as `Reply-To`, so "reply" in Gmail answers the reader.

## Set it up

### Gmail

1. Create a Gmail account only for this. The password from step 3 gives access to the whole mailbox.
2. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/twosv). App passwords need it.
3. Create an [app password](https://myaccount.google.com/apppasswords). It has 16 letters, and Google shows it only once. Leave out the spaces.

Gmail refuses the normal password here. When the normal password of the account changes, Google cancels its app passwords, and you need a new one.

### Cloudflare

1. Open Workers & Pages, then the project, then Settings, then Variables and Secrets.
2. Add these two as secrets, under **Production** and again under **Preview**:

   | Name                 | Value                  |
   | -------------------- | ---------------------- |
   | `GMAIL_USER`         | The full Gmail address |
   | `GMAIL_APP_PASSWORD` | The app password       |

3. Deploy again. A deployment only knows the secrets that were there when it was made.

The project's compatibility date must be 2026-08-04 or later. For an older date, add the compatibility flag `nodejs_compat`, because Nodemailer uses parts of Node.js.

Never put the two values in a file of this repository.

## Why the function opens the connection itself

Nodemailer normally looks up the address of `smtp.gmail.com` and connects to the IP. In Cloudflare's runtime that fails with `ESOCKET`. The function passes `getSocket`, which connects by name with `node:tls`. Do not remove it.

The port is 465. Cloudflare blocks port 25.

## When a message is not sent

Open the browser's network tab, send a message and look at the answer of `/api/feedback`.

| Answer                 | Meaning                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| `204`                  | Sent. A robot that filled in the hidden field gets this too, but nothing is sent |
| `400`                  | The message is empty or too long, or the email address makes no sense            |
| `403`                  | The form was posted from another site                                            |
| `503`                  | A secret is missing in this environment, or it was added after the deployment    |
| `502` with `EAUTH 535` | Gmail refused the login. Check both values                                       |
| `502` with `ESOCKET`   | No connection to Gmail. See the part above                                       |

The full error is in the logs of the function: the deployment, then Functions, then the real-time logs.

## Limits

- `pnpm dev` does not run functions, so the form says there that the message was not sent.
- There is no captcha, only the hidden field. If spam gets through, add [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/).
- Gmail limits how many messages an account can send in a day.
- Other hosts do not run `functions/`. The form then says that the message was not sent, and the link to GitHub still works.
