import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubeDownload from './components/YouTubeDownload';
import './App.css';

function App() {
  const [user, setUser] = useState(() => localStorage.getItem('chatapp_user'));
  const [firstName, setFirstName] = useState(() => localStorage.getItem('chatapp_firstName') || '');
  const [lastName, setLastName] = useState(() => localStorage.getItem('chatapp_lastName') || '');
  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (username, first = '', last = '') => {
    localStorage.setItem('chatapp_user', username);
    localStorage.setItem('chatapp_firstName', first);
    localStorage.setItem('chatapp_lastName', last);
    setUser(username);
    setFirstName(first);
    setLastName(last);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    localStorage.removeItem('chatapp_firstName');
    localStorage.removeItem('chatapp_lastName');
    setUser(null);
    setFirstName('');
    setLastName('');
  };

  if (!user) return <Auth onLogin={handleLogin} />;

  return (
    <div className="app-with-tabs">
      <div className="app-tab-bar">
        <button
          className={`app-tab${activeTab === 'chat' ? ' active' : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          Chat
        </button>
        <button
          className={`app-tab${activeTab === 'youtube' ? ' active' : ''}`}
          onClick={() => setActiveTab('youtube')}
        >
          YouTube Channel Download
        </button>
        <div className="app-tab-spacer" />
        <button className="app-tab-logout" onClick={handleLogout}>Log out</button>
      </div>
      <div className="app-tab-content">
        {activeTab === 'chat' && (
          <Chat username={user} firstName={firstName} lastName={lastName} onLogout={handleLogout} />
        )}
        {activeTab === 'youtube' && <YouTubeDownload />}
      </div>
    </div>
  );
}

export default App;
