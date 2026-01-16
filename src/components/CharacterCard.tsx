import React from 'react';
import { Character } from '../types';
import { Trash2, User } from 'lucide-react';

interface CharacterCardProps {
  character: Character;
  onDelete: (id: string) => void;
}

export const CharacterCard: React.FC<CharacterCardProps> = ({ character, onDelete }) => {
  return (
    <div className="bg-zinc-900/50 backdrop-blur-sm p-4 rounded-2xl border border-zinc-800 flex items-start gap-4 transition-all hover:border-zinc-700 hover:bg-zinc-900/80">
      <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden border border-zinc-700">
        {character.avatarUrl ? (
          <img src={character.avatarUrl} alt={character.name} className="w-full h-full object-cover" />
        ) : (
          <User className="w-8 h-8 text-zinc-500" />
        )}
      </div>
      <div className="flex-1">
        <h3 className="font-bold text-lg text-white">{character.name}</h3>
        <p className="text-xs text-zinc-500 mb-1">Visual Identity (AI Refined):</p>
        <p className="text-sm text-zinc-400 line-clamp-2">{character.visualPrompt}</p>
      </div>
      <button 
        onClick={() => onDelete(character.id)}
        className="text-red-400/70 hover:text-red-400 p-2 hover:bg-red-900/20 rounded-full transition-colors"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
};