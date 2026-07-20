<div align="center">
  <img
    width="1200"
    height="475"
    alt="Google AI Studio Banner"
    src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png"
  />
</div>

# AI Studio Application

This repository contains the source code for an AI Studio application. Follow the instructions below to set up and run the project on your local machine.

## Live Project

View the application in Google AI Studio:

**https://ai.studio/apps/098de79c-93ee-4209-8d30-0eb10f7a5e65**

---

## Prerequisites

Before getting started, ensure you have the following installed:

- **Node.js** (Latest LTS version recommended)
- **npm** (Included with Node.js)

---

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd <repository-folder>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root (if it doesn't already exist) and add your Google Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

---

## Running the Application

Start the development server:

```bash
npm run dev
```

Once the server is running, open the local URL displayed in your terminal (typically `http://localhost:3000`) in your web browser.

---

## Tech Stack

- Google AI Studio
- Gemini API
- Node.js
- npm

---

## Notes

- Ensure your **Gemini API Key** is valid and has the necessary permissions.
- Never commit your `.env.local` file or API keys to version control.
- For production deployment, configure your environment variables securely through your hosting provider.

---

## License

This project is intended for educational and development purposes unless otherwise specified.