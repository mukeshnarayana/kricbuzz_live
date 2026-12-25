import { useRef, useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';
import { askMatch } from '../api/client';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'What is the current run rate?',
];

export default function AskMatch({ matchId }) {
  const [question, setQuestion] = useState('');
  const [qaList, setQaList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  const submitQuestion = async (qText) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;

    setError('');
    setLoading(true);
    try {
      const res = await askMatch(matchId, trimmed);
      setQaList((prev) => [{ q: trimmed, a: res.answer }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    if (!SpeechRecognitionAPI) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuestion(transcript);
        submitQuestion(transcript);
      }
    };
    recognition.onerror = () => {
      setError('Voice recognition failed. Please type your question.');
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <section aria-label="Ask the Match AI" className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">Ask the Match</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Answers are grounded strictly in live match data stored in MongoDB.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => submitQuestion(q)}
              disabled={loading}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="mt-3 flex items-center gap-2"
        >
          <label htmlFor="ask-input" className="sr-only">
            Ask a match question
          </label>
          <input
            id="ask-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about scorers, wickets, run rate..."
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
          />

          {SpeechRecognitionAPI && (
            <button
              type="button"
              onClick={handleVoice}
              aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
              className={`rounded-xl p-2.5 transition ${
                listening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}

          <button
            type="submit"
            disabled={loading}
            aria-label="Submit question"
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
      </div>

      {loading && (
        <div className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      )}

      {qaList.length === 0 && !loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
          Pick a quick question above or ask your own!
        </div>
      ) : (
        <ul className="space-y-2.5">
          {qaList.map((item, idx) => (
            <li key={idx} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-orange-600">Q: {item.q}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{item.a}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
