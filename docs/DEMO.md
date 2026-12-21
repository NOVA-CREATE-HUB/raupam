# Five-minute demonstration

This script shows live changes: a student applies, you write a publication and see it on the public site, then you change a pillar, a colour and a sentence of the site itself. It works without internet, because the project can run on one computer with its local database.

## Before you start

1. In the project folder, run `npm run build`, then `npm start`. Leave the terminal open. If Supabase values are set in `backend/.env` and `frontend/.env`, this changes your real project. Leave them blank, and build again, to use the local database.
2. Have the CMS sign-in ready. The first start prints it in the terminal, unless you set `LOCAL_ADMIN_PASSWORD`. This first account is a super administrator, so it can do every step. If `backend/.data` was made by an older version, stop the server and run `npm run mandate -w backend` once, or delete that folder to start again.
3. Open two browser windows side by side:
   - **Public:** http://localhost:4000
   - **CMS:** http://localhost:4000/admin, signed in, on the Dashboard
4. Set the browser zoom so that people at the back can read it.
5. Rehearse once. Then delete the publication and message you made, and put back what you changed in Settings (see [After the demonstration](#after-the-demonstration)).

If you show the online site instead, use its address in place of `http://localhost:4000`, and keep the local copy running as a fallback.

## Script

### 0:00 The public site (45 seconds)

- Open the home page. Say: "This is the site for the Real African Union – The Pan-African Mandate. The artwork is the mural and logo we were given, and the colours are taken from the logo."
- Move the divider between the sketch and the mural.
- Scroll past the three production engines and the 12 pillars to **Our symbol**, and show how the emblem comes apart into layers.
- Open **Publications** in the menu. Say: "The programmes and publications are samples, and are marked as samples."

### 0:45 A student asks to join (55 seconds)

- Select **Join** in the menu. Choose **Join a campus or high-school chapter**.
- Fill in the form with made-up details, and an email address that nobody uses. Choose **High school** as the level of study.
- Tick **I am under 18**. Fields for a parent or guardian appear. Leave them empty and select **Send**. The form refuses.
- Say: "Somebody under 18 cannot apply without a parent or guardian. The server checks this too, not only the page."
- Fill in the guardian's name and a different email address, tick the box that says they agree, and select **Send**.
- Point to the new strip in the cloth. Say: "The cloth shows a pattern for each message. It never shows names or text."

### 1:40 Write and publish (60 seconds)

- In the CMS window, on the Dashboard, select **Write a publication**.
- Title: `A live change for the judges`.
- Summary: `This was written during the demonstration.`
- Type one sentence in the body.
- Under **Where it belongs**, choose the **Type** **Congress news** and any **Pillar**. Under **In lists**, turn on **Sample**, because this is not real news.
- Select **Preview**. It shows the publication as you type, before it is saved. Show **Phone** and **Desktop**, then select **Preview** again to close it.
- Select **Publish**. In the green note that says it is live, select **View on site**.
- In the public window, open **Publications**. It is in the list, under the flagship report.

### 2:40 Change a pillar (30 seconds)

- In the CMS menu, open **Our work**, then **Pillars**, and choose **Food & Land Systems**.
- Add a few words to **Mission** and select **Publish changes**.
- Open that pillar on the public site, under **Our work**. The new words are there.
- Say: "There is no rebuild. A saved change is public at once."

### 3:10 Change the look and the words (50 seconds)

- Open **Settings**, then **Colours and fonts**. Under **Light**, in **Buttons and accents**, type `#2b6332`, the green of the logo. The samples change. Select **Save colours and fonts**.
- Open **Annual rhythm**. Change **Current quarter** and select **Save annual rhythm**.
- Open **Site wording**. In **Find a sentence**, type `Latest publications`. Change **Publications heading**, under **Home page**, to `New from RAU-PAM`. Select **Save site wording**.
- Go back to the public window and open the home page. The buttons are green, the chosen quarter has the mark "This quarter", and the heading has the new words.
- Say: "An administrator can change the wording, colours, pictures and effects of the whole site without a developer."

### 4:00 Answer the student (40 seconds)

- Select the bell. It shows an unread message. Open **Messages** and select the one you sent.
- Show the marks **Chapter** and **Under 18**, and the panel **Under 18: parent or guardian**. Say: "The CMS leaves this person out of every announcement."
- Write a short reply and select **Send email**.
- Open **Notifications**, then **Delivery log**. Show the entry.
- Without a Resend key it says **Simulated**. Say so: "No email service is connected here, so the system records the message and does not pretend it was sent. The message stays unanswered until a reply really goes out."

### 4:40 Close (20 seconds)

- Say: "Editors can write, and only administrators can publish. Everything goes through the server, which checks each role. The public key cannot write to the database at all."
- Finish on the home page.

## If you have one more minute

- **Settings**, **Effects and features**: turn off **All animations**, save, and reload the home page. The whole site keeps still, and every word and picture stays. Turn it on again.
- **Settings**, **Home sections**: move **Our symbol** up with its arrow, save, and reload the home page. Put it back.
- The join page: choose **Register interest in the Cooperative Fund**. Show the notice that no money is collected.
- **Publications** in the CMS: show the sample in review, "The left hand washes the right", and its menu.
- The public site: open the old address `/story`. It leads to the About page.

## If something goes wrong

| Step | Problem | What to do |
| --- | --- | --- |
| Any | The online site is slow or the internet fails | Use the local copy at http://localhost:4000. It needs no internet |
| Any | The local server stopped | Run `npm start` again. Saved content is still there |
| Sign in | Supabase cannot be reached | Use the local copy, which has its own sign-in |
| Sign in | You lost the local password | Stop the server, delete `backend/.data`, and start again. This resets the content and makes a new password |
| Join form | It does not accept the guardian's email address | It must be different from the applicant's |
| Join form | It says there were too many tries | The limit is 5 forms in 10 minutes, and forms that the server refused count too. Restart the local server, or carry on with a message sent earlier |
| Publish | The CMS says something is missing | Read the message. A main picture needs a description. Describe it or remove the picture |
| Publish | It says someone else saved the item | Choose which version to keep. This is a feature worth showing |
| Public page | The old text or colour is still there | Reload the page. An open page looks for changes only when you come back to its tab or window |
| Colours | A warning says text would be hard to read | Choose another colour. `#2b6332` passes |
| Email or SMS | It fails or is slow | Show the **Delivery log**, which says what happened. Do not wait for it to arrive |
| Email or SMS | You want to show a real message | Send it to your own address before the demonstration, and keep the received message open |
| Everything | The computer fails | Show a screen recording made during your rehearsal |

## After the demonstration

- Delete the publication and the message you made.
- Take your words out of the pillar's **Mission**, and select **Publish changes**.
- In **Annual rhythm**, put **Current quarter** back.
- In **Colours and fonts**, select **Back to the logo colours**, then **Use the logo colours**, and save.
- In **Site wording**, find `New from RAU-PAM`, select **Use the original**, and save.
- Put back anything else you changed in Settings.
