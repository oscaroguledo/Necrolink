import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GraveyardStats } from '@/components/graveyard/GraveyardStats';
import type { ResultStatus } from '@/components/status';

describe('GraveyardStats', () => {
  test('renders all four stat cards', () => {
    const counts: Record<ResultStatus, number> = {
      ghost: 5,
      zombie: 3,
      lost: 2,
      living: 10,
      error: 0,
    };
    
    render(<GraveyardStats counts={counts} />);
    
    // Check for counts
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    
    // Check for labels (plural form)
    expect(screen.getByText('Ghosts')).toBeInTheDocument();
    expect(screen.getByText('Zombies')).toBeInTheDocument();
    expect(screen.getByText('Lost souls')).toBeInTheDocument();
    expect(screen.getByText('Living')).toBeInTheDocument();
  });
  
  test('shows singular labels for count of 1', () => {
    const counts: Record<ResultStatus, number> = {
      ghost: 1,
      zombie: 1,
      lost: 1,
      living: 1,
      error: 0,
    };
    
    render(<GraveyardStats counts={counts} />);
    
    // Singular forms
    expect(screen.getByText('Ghost')).toBeInTheDocument();
    expect(screen.getByText('Zombie')).toBeInTheDocument();
    expect(screen.getByText('Lost soul')).toBeInTheDocument();
    // "Living" stays the same in singular
    expect(screen.getByText('Living')).toBeInTheDocument();
  });
  
  test('handles zero counts', () => {
    const counts: Record<ResultStatus, number> = {
      ghost: 0,
      zombie: 0,
      lost: 0,
      living: 0,
      error: 0,
    };
    
    render(<GraveyardStats counts={counts} />);
    
    // All should show 0
    const zeros = screen.getAllByText('0');
    expect(zeros).toHaveLength(4); // ghost, zombie, lost, living
  });
});
