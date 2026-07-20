import { useEffect, useState } from 'react';

export function App() {
  const [hello, setHello] = useState(null);
  const [text, setText] = useState('');
  const [savedText, setSavedText] = useState('');
  const [status, setStatus] = useState('Loading…');

  useEffect(() => {
    Promise.all([
      fetch('/api/hello').then(checkResponse),
      fetch('/api/message').then(checkResponse)
    ])
      .then(([helloResponse, messageResponse]) => {
        setHello(helloResponse);
        setText(messageResponse.text);
        setSavedText(messageResponse.text);
        setStatus('Ready');
      })
      .catch(() => setStatus('Could not reach the API'));
  }, []);

  async function saveMessage(event) {
    event.preventDefault();
    setStatus('Saving…');

    try {
      const message = await fetch('/api/message', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text })
      }).then(checkResponse);

      setText(message.text);
      setSavedText(message.text);
      setStatus('Saved');
    } catch {
      setStatus('Save failed');
    }
  }

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">FULL-STACK CONTAINER DEMO</p>
        <h1>Hello World <span>from the frontend</span></h1>
        <p className="intro">One page, one API, and one persistent SQLite database.</p>
      </section>

      <section className="grid" aria-live="polite">
        <article>
          <div className="number">01</div>
          <h2>Backend</h2>
          <p>{hello?.message ?? 'Contacting the backend API…'}</p>
        </article>
        <article>
          <div className="number">02</div>
          <h2>Database</h2>
          <p>{hello?.databaseMessage ?? 'Reading from SQLite…'}</p>
        </article>
      </section>

      <section className="editor">
        <div>
          <p className="eyebrow">CRUD EXAMPLE</p>
          <h2>Update the message</h2>
          <p className="muted">The value survives container restarts in a Podman volume.</p>
        </div>
        <form onSubmit={saveMessage}>
          <label htmlFor="message">Persistent message</label>
          <div className="input-row">
            <input
              id="message"
              value={text}
              onChange={(event) => setText(event.target.value)}
              minLength="1"
              maxLength="200"
              required
            />
            <button type="submit" disabled={!text.trim() || text === savedText}>Save</button>
          </div>
          <small>{status}</small>
        </form>
      </section>
    </main>
  );
}

async function checkResponse(response) {
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}
