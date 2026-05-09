import { useEffect, useMemo, useState } from "react";
import Setup from "./components/Setup";
import Chat from "./components/Chat";

const storageKey = "lovevault-user-name";

function App() {
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved) {
      setUserName(saved);
    }
  }, []);

  const appStyle = useMemo(
    () => ({
      minHeight: "100vh",
      backgroundColor: "#0d0d14",
      color: "#f0e6ff",
      fontFamily: "'DM Sans', sans-serif",
    }),
    []
  );

  const handleSetupSubmit = (name) => {
    window.localStorage.setItem(storageKey, name);
    setUserName(name);
  };

  return (
    <div style={appStyle}>
      <style>{globalStyles}</style>
      {userName ? <Chat userName={userName} /> : <Setup onSubmit={handleSetupSubmit} />}
    </div>
  );
}

const globalStyles = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Playfair+Display:wght@700&display=swap');

* {
  box-sizing: border-box;
}

html, body, #root {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background-color: #0d0d14;
}

input, button {
  font-family: 'DM Sans', sans-serif;
}

button:active {
  transform: scale(0.98);
}
`;

export default App;
