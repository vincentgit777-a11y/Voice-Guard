import { useConversationStore } from '../stores/conversationStore';

export function PermissionError() {
  const { permissionError, setPermission } = useConversationStore();

  if (!permissionError) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-navy-900 border border-red-500 rounded-xl p-6 max-w-md">
        <div className="flex items-center space-x-3 mb-4">
          <span className="text-2xl">⚠️</span>
          <h3 className="text-lg font-medium text-red-400">Microphone Access Required</h3>
        </div>
        <p className="text-slate-300 mb-4">{permissionError}</p>
        <div className="flex space-x-2 justify-end">
          <button
            onClick={() => setPermission(true, null)}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded text-sm transition-colors"
          >
            Got it
          </button>
          <button
            onClick={() => setPermission(false, null)}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-sm transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}