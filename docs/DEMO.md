# Five-minute demonstration

This script shows live changes: write an update, publish it, see it on the public site, then change a colour and a sentence of the site itself. It works without internet, because the project can run on one computer with its local database.

## Before you start

1. In the project folder, run `npm run build`, then `npm start`. Leave the terminal open. If Supabase values are set in `backend/.env` and `frontend/.env`, this changes your real project. Leave them blank, and build again, to use the local database.
2. Have the CMS sign-in ready. The first start prints it in the terminal, unless you set `LOCAL_ADMIN_PASSWORD`. This first account is a super administrator, so it can do every step.
3. Open two browser windows side by side:
   - **Public:** http://localhost:4000
   - **CMS:** http://localhost:4000/admin, signed in, on the Dashboard
4. Set the browser zoom so that people at the back can read it.
5. Rehearse once. Then delete the update and message you made, and put back what you changed in Settings (see [After the demonstration](#after-the-demonstration)).

If you show the online site instead, use its address in place of `http://localhost:4000`, and keep the local copy running as a fallback.

## Script

### 0:00 The public site (40 seconds)

- Open the home page. Say: "This is the site for the Real African Union, the Pan-African Mandate. The artwork is the mural and logo we were given, and the colours are taken from the logo."
- Move the divider between the sketch and the mural.
- Scroll to the emblem and show how it comes apart into layers.
- Say: "The initiatives and updates are samples and are marked as samples."

### 0:40 A visitor writes in (40 seconds)

- Open **Contact** in the menu, which leads to the join page. Choose a subject and fill in a name, an email address and a short message. Use made-up details.
- Select **Add your thread**.
- Point to the new strip in the cloth. Say: "The cloth shows a pattern for each message. It never shows names or text."

### 1:20 Write an update (50 seconds)

- In the CMS window, on the Dashboard, select **Write an update**.
- Title: `A live change for the judges`.
- Summary: `This was written during the demonstration.`
- Type one sentence in the body.
- Under **In lists**, turn on **Sample**, because this is not real news.
- Select **Preview**. It shows the update as you type, before it is saved. Show **Phone** and **Desktop**, then select **Preview** again to close it.

### 2:10 Publish it (30 seconds)

- Select **Publish**.
- In the green note that says it is live, select **View on site**. The update is public.
- In the public window, open **Updates**. It is in the list.

### 2:40 Change it (30 seconds)

- In the CMS, change the title to `A live change, edited`. Select **Publish changes**.
- Reload the public page. The new title is there.
- Say: "There is no rebuild. A saved change is public at once."

### 3:10 Change the look and the words (50 seconds)

- In the CMS, open **Settings**, then **Colours and fonts**.
- Under **Light**, in **Buttons and accents**, type `#2b6332`, the green of the logo. The samples change. Select **Save colours and fonts**.
- Open **Site wording**. In **Find a sentence**, type `Add your thread`. It finds **Send button**, under **Join page and form**. Change it to `Send your thread`. Select **Save site wording**.
- Reload the public join page. The buttons are green, and the button under the form has the new words. The button at the top keeps its words, because it is set under **Navigation**. The search lists it under **In other places**.
- Say: "An administrator can change the wording, colours, pictures and effects of the whole site without a developer."

### 4:00 Answer the visitor (40 seconds)

- Open **Messages** and select the message you sent at 0:40.
- Write a short reply and select **Send email**.
- Open **Notifications**, then **Delivery log**. Show the entry.
- Without a Resend key it says **Simulated**. Say so: "No email service is connected here, so the system records the message and does not pretend it was sent. The message stays unanswered until a reply really goes out."

### 4:40 Close (20 seconds)

- Say: "Editors can write, and only administrators can publish. Everything goes through the server, which checks each role. The public key cannot write to the database at all."
- Finish on the home page.

## If you have one more minute

- **Settings**, **Effects and features**: turn off **Emblem that comes apart**, save, and reload the home page. The emblem stays, without the movement. Turn it on again. Then turn off **All animations** to show the whole site keeping still at once.
- **Settings**, **Home sections**: move **Gallery** up with its arrow, save, and reload the home page. Put it back.
- **Content**: show the scheduled sample, "Walk to the Wall", the sample in review, "The left hand washes the right", and the menu of each.

## If something goes wrong

| Step | Problem | What to do |
| --- | --- | --- |
| Any | The online site is slow or the internet fails | Use the local copy at http://localhost:4000. It needs no internet |
| Any | The local server stopped | Run `npm start` again. Saved content is still there |
| Sign in | Supabase cannot be reached | Use the local copy, which has its own sign-in |
| Sign in | You lost the local password | Stop the server, delete `backend/.data`, and start again. This resets the content and makes a new password |
| Join form | It says there were too many tries | The limit is 5 forms in 10 minutes. Restart the local server, or carry on with a message sent earlier |
| Publish | The CMS says something is missing | Read the message. A main picture needs a description. Describe it or remove the picture |
| Publish | It says someone else saved the item | Choose which version to keep. This is a feature worth showing |
| Public page | The old text or colour is still there | Reload the page |
| Colours | A warning says text would be hard to read | Choose another colour. `#2b6332` passes |
| Email or SMS | It fails or is slow | Show the **Delivery log**, which says what happened. Do not wait for it to arrive |
| Email or SMS | You want to show a real message | Send it to your own address before the demonstration, and keep the received message open |
| Everything | The computer fails | Show a screen recording made during your rehearsal |

## After the demonstration

- Delete the update and the message you made.
- In **Colours and fonts**, select **Back to the logo colours**, then **Use the logo colours**, and save.
- In **Site wording**, find `Send your thread`, select **Use the original**, and save.
- Put back anything else you changed in Settings.
