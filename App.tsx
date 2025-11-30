import React, { useState } from 'react';
import SetupScreen from './components/SetupScreen';
import SessionScreen from './components/SessionScreen';
import { InterviewTopic, Language } from './types';

const App: React.FC = () => {
  const [hasStarted, setHasStarted] = useState(false);
  const [topic, setTopic] = useState<InterviewTopic>(InterviewTopic.REACT);
  const [language, setLanguage] = useState<Language>(Language.ENGLISH);

  const handleStart = (selectedTopic: InterviewTopic, selectedLanguage: Language) => {
    setTopic(selectedTopic);
    setLanguage(selectedLanguage);
    setHasStarted(true);
  };

  const handleEnd = () => {
    setHasStarted(false);
  };

  return (
    <>
      {!hasStarted ? (
        <SetupScreen onStart={handleStart} />
      ) : (
        <SessionScreen topic={topic} language={language} onEndSession={handleEnd} />
      )}
    </>
  );
};

export default App;