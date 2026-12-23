import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Lock, Plus, ArrowRight, Sparkles, Check, Users, Link2 } from 'lucide-react';
import {
  baseSupabase,
  getRecentRooms,
  getRoomNames,
  MAX_ROOM_NAME_LENGTH,
  recordRecentRoom,
  setRoomName,
  setSavedPin,
} from '../lib/supabase';
import { getErrorMessage } from '../lib/errors';

export function HomePage() {
  const navigate = useNavigate();
  const [roomName, setRoomNameInput] = useState('');
  const [pin, setPin] = useState('');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recentRooms, setRecentRooms] = useState<string[]>(() => getRecentRooms());
  const [roomNames, setRoomNames] = useState<Record<string, string>>({});
  const [roomNamesError, setRoomNamesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getRoomNames(recentRooms).then((names) => {
      if (active) {
        setRoomNames(names);
        setRoomNamesError(null);
      }
    }).catch((err: unknown) => {
      if (active) setRoomNamesError(getErrorMessage(err, 'Could not load room names.'));
    });
    return () => {
      active = false;
    };
  }, [recentRooms]);

  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    if (isStandalone && recentRooms.length > 0) {
      void navigate({ to: '/room/$roomId', params: { roomId: recentRooms[0] } });
    }
  }, [navigate, recentRooms]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = roomName.trim();
    if (!trimmedName) {
      setErrorMsg('Enter a name for your room.');
      return;
    }

    setCreating(true);
    setErrorMsg(null);

    try {
      const { data, error } = await baseSupabase.rpc('create_room', {
        optional_pin: pin.trim() || null,
      });
      if (error) throw error;
      const roomId = String(data);
      recordRecentRoom(roomId);
      setRecentRooms(getRecentRooms());
      if (pin.trim()) setSavedPin(roomId, pin);

      try {
        await setRoomName(roomId, trimmedName);
      } catch (err) {
        setErrorMsg(`Room created, but its name could not be saved: ${getErrorMessage(err, 'Please try again.')}`);
        return;
      }

      setRoomNames((names) => ({ ...names, [roomId]: trimmedName }));
      void navigate({ to: '/room/$roomId', params: { roomId } });
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Failed to create room'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="page home-page">
      <div className="home-layout">
        <section className="home-intro">
          <div className="eyebrow"><span className="eyebrow-dot"/> A LITTLE LESS TO REMEMBER</div>
          <h1>Life is better <em>shared.</em></h1>
          <p className="intro-copy">
            A little space for all the things you do together. Make a list, share it with your people, and get on with your day.
          </p>
          <div className="intro-points">
            <span><span className="point-icon"><Users size={15}/></span> Better together</span>
            <span><span className="point-icon"><Link2 size={15}/></span> Simple to share</span>
          </div>
          <div className="intro-art" aria-hidden="true">
            <div className="art-sparkle"><Sparkles size={20}/></div>
            <div className="art-card">
              <span className="art-card-label">A LITTLE MORE SPACE</span>
              <div className="art-line"><span><Check size={14}/></span><i/></div>
              <div className="art-line"><span><Check size={14}/></span><i/></div>
              <div className="art-line art-line-last"><span/><i/></div>
            </div>
            <div className="art-note"><span>✳</span> You&apos;ve got this.</div>
          </div>
        </section>

        <div className="home-side">
          <section className="surface create-room-card">
            <div className="card-kicker"><span className="small-icon"><Plus size={19}/></span> YOUR SPACE STARTS HERE</div>
            <h2>Start a shared list</h2>
            <p className="muted">Create a room, then invite your people with a link.</p>
            <form onSubmit={handleCreateRoom} className="create-room-form">
              <label className="field">
                <span className="field-label">Room name</span>
                <input
                  type="text"
                  value={roomName}
                  onChange={(event) => setRoomNameInput(event.target.value)}
                  placeholder="e.g. Family chores"
                  maxLength={MAX_ROOM_NAME_LENGTH}
                  required
                />
                <span className="field-help">Choose a name everyone will recognize.</span>
              </label>
              <label className="field">
                <span className="field-label">Room PIN <span className="optional">Optional</span></span>
                <div className="input-with-icon">
                  <Lock size={16} aria-hidden="true"/>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    placeholder="Add a PIN"
                    autoComplete="new-password"
                  />
                </div>
                <span className="field-help">Leave blank to use the room link only.</span>
              </label>
              {errorMsg && <p role="alert" className="form-error">{errorMsg}</p>}
              <button type="submit" disabled={creating} className="button button-primary button-wide">
                {creating ? 'Creating your room...' : 'Create shared room'}
                <ArrowRight size={17} aria-hidden="true"/>
              </button>
            </form>
            <div className="card-footnote"><Lock size={14}/> Share your room link only with people you trust.</div>
          </section>

          {recentRooms.length > 0 && (
            <section className="recent-section">
              <div className="section-heading">
                <div><span className="section-overline">PICK UP WHERE YOU LEFT OFF</span><h2>Recent rooms</h2></div>
                <span className="count-badge">{recentRooms.length}</span>
              </div>
              {roomNamesError && <p role="alert" className="form-error">{roomNamesError}</p>}
              <ul className="recent-list">
                {recentRooms.map((id) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => void navigate({ to: '/room/$roomId', params: { roomId: id } })}
                      className="recent-room"
                    >
                      <span className="recent-icon"><Link2 size={16}/></span>
                      <span className="recent-details"><strong>{roomNames[id] ?? 'Shared room'}</strong><span>{id}</span></span>
                      <ArrowRight size={17} aria-hidden="true"/>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}