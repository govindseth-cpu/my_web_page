import { createContext, useContext, useState } from 'react';

const AgentContext = createContext(null);

export function AgentProvider({ children }) {
  const [activeGoal, setActiveGoal] = useState(null);
  const [planTasks, setPlanTasks] = useState([]);
  const [thinkingSummary, setThinkingSummary] = useState('');
  const [executionLogs, setExecutionLogs] = useState([]);
  const [finalReport, setFinalReport] = useState(null);

  const loadGoalState = ({ goal, tasks = [], logs = [], thinking_summary = '', final_report = null }) => {
    setActiveGoal(goal);
    setPlanTasks(tasks);
    setExecutionLogs(logs);
    setThinkingSummary(thinking_summary || '');
    setFinalReport(final_report || goal?.final_report || null);
  };

  const resetWorkspace = () => {
    setActiveGoal(null);
    setPlanTasks([]);
    setThinkingSummary('');
    setExecutionLogs([]);
    setFinalReport(null);
  };

  return (
    <AgentContext.Provider
      value={{
        activeGoal,
        setActiveGoal,
        planTasks,
        setPlanTasks,
        thinkingSummary,
        setThinkingSummary,
        executionLogs,
        setExecutionLogs,
        finalReport,
        setFinalReport,
        loadGoalState,
        resetWorkspace,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent() {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error('useAgent must be used inside AgentProvider');
  return ctx;
}

