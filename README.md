# Jarvis: a voice assistant for your GitHub

Talk to GitHub instead of clicking through it. Jarvis is a small floating window that listens to your voice, works out what you want, and does it on your own GitHub account. It replies out loud and asks when it needs more detail.

Built for the **AI Agent Hackathon 2026**.

URL to demo-video --> https://drive.google.com/file/d/1aZsG7Q562sMzCVrPyki_JMaAN1FXDGGH/view?usp=drivesdk

URL --> https://ai-github-agent-m7th.onrender.com/
(note: hosted on render free tier - please allow 30 seconds for initial wake up.)

## What it can do

- Open GitHub pages in Microsoft Edge
- Create repositories and add files (drop a file on the window, then refer to it by name)
- Open issues and pull requests, and change your profile, through the GitHub API
- Ask follow-up questions when something is missing, such as which repository or folder
- **Pause** and **Resume** by voice or button
- Ask for a spoken or typed "yes" before risky actions: deleting, replacing a file, making a repo public, or any change sent through the general API tool

Jarvis only works on **your own account and repositories**. Requests for anyone else's are rejected by the code.

Example commands:

> "Open GitHub"
> "Create a private repository named jarvis-test"
> "Add route.ts to jarvis-test"
> "List my repositories"
> "Pause" / "Resume"

## How it works

```
Voice → Whisper (runs locally) → Gemini picks a tool → app runs it → spoken reply
                                                       ├─ opens Edge
                                                       └─ calls the GitHub API
```

| Part | Tool |
|---|---|
| Floating window | Electron |
| Speech to text | Whisper (`whisper-base.en`) via Transformers.js, on your computer |
| Reasoning | Gemini API (free tier) with function calling |
| Spoken replies | Built-in browser speech synthesis |
| GitHub actions | Octokit |

## Setup

You need [Node.js](https://nodejs.org) (LTS) and Microsoft Edge. These steps were written for Windows.

1. Clone the repo and open it in VS Code. Keep it **outside OneDrive** (for example `C:\jarvis`), since syncing can break installs.
2. Install packages:
   ```bash
   npm install
   ```
   If npm warns about blocked install scripts, run:
   ```bash
   npm install-scripts approve electron
   npm rebuild electron
   ```
3. Create a file named `.env` (copy `.env.example`) and fill it in:
   ```
   GITHUB_TOKEN=your_github_token
   GEMINI_API_KEY=your_gemini_key
   GEMINI_MODEL=gemini-3.8-flash
   ```
4. Start the app:
   ```bash
   npm start
   ```
5. Type a command, or click **Start mic** and speak.

### Getting the keys

- **GitHub token:** Settings → Developer settings → Personal access tokens → *Tokens (classic)*. Tick `repo` and `user`. Add `delete_repo` only if you want Jarvis to delete repositories. Set a short expiry.
- **Gemini key:** create a free key in Google AI Studio.

## Good to know

- The first voice command downloads the speech model and can take a few minutes.
- The mic ignores you while Jarvis is speaking. Use the Pause button or type instead.
- "Pause" stops Jarvis before its next step. A request already sent to GitHub still finishes.
- Free Gemini models sometimes report high demand. Jarvis retries a few times. You can also try a lighter model in `.env`, such as `gemini-3.5-flash-lite`.
- On the free tier, Google may use your prompts to improve its models. Don't upload secrets or private code.
- Jarvis refuses `.env` files when you drop them on the window.

## Security

- Keep your keys only in `.env`. It is listed in `.gitignore`, so it should never be committed.
- If a key is ever pasted somewhere public, delete it and create a new one.
- The token is powerful, so use an expiry date and delete it when you're done.

## Limits

- Not every GitHub setting is available through the API. For those, Jarvis can open the right page in Edge for you to change by hand.
- Voice recognition is basic: no wake word, and noisy rooms can cause mistakes. Typing always works.
