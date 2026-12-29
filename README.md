# LiveClass Studio (Python / FastAPI)

## Run on your computer
    pip install -r requirements.txt
    uvicorn app:app --reload
Open http://localhost:8000 (Chrome or Edge).

## Host free on Render
1. Unzip, then upload the files (keep the static folder) to a new GitHub repository.
2. At https://render.com choose New > Web Service and select the repository. Pick the Free plan.
3. Build: pip install -r requirements.txt
   Start: uvicorn app:app --host 0.0.0.0 --port $PORT
4. Environment: ARENA_API_KEY (from https://platform.arena.ai), optional ARENA_MODEL.

## Limits
- Free hosting erases saved data on restart or sleep: download reports right after class.
- Video goes directly from the teacher's computer to each student. Use it for small classes.
- Some mobile or school networks need a TURN server. Set ICE_SERVERS to a JSON list, e.g.
  [{"urls":"turn:HOST:3478","username":"U","credential":"P"}]
- PowerPoint: export to PDF first.
- Transcription needs Chrome or Edge. Each speaker presses "Transcribe my speech".
- Not included: administrator accounts, login/passwords, PostgreSQL, cloud storage,
  server-side recording, animated reactions, PDF transcript export.
