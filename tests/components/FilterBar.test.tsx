import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterBar } from '@/components/graveyard/FilterBar';
import type { ResultStatus } from '@/components/status';

describe('FilterBar', () => {
  const counts: Record<ResultStatus, number> = {
    ghost: 5,
    zombie: 3,
    lost: 2,
    living: 10,
    error: 0,
  };

  test('renders all filter tabs', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    // Check for filter tabs
    expect(screen.getByText(/All/)).toBeInTheDocument();
    expect(screen.getByText(/Ghosts/)).toBeInTheDocument();
    expect(screen.getByText(/Zombies/)).toBeInTheDocument();
    expect(screen.getByText(/Lost souls/)).toBeInTheDocument();
    expect(screen.getByText(/Living/)).toBeInTheDocument();
  });
  
  test('shows correct counts in filter tabs', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    // Each count sits in its own <span>, so match the tab's accessible name
    expect(screen.getByRole('tab', { name: 'All (20)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Ghosts (5)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Zombies (3)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Lost souls (2)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Living (10)' })).toBeInTheDocument();
  });
  
  test('calls onFilterChange when filter tab clicked', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    const ghostsTab = screen.getByText(/Ghosts/);
    fireEvent.click(ghostsTab);
    
    expect(onFilterChange).toHaveBeenCalledWith('ghost');
  });
  
  test('calls onSortChange when sort dropdown changed', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    const sortSelect = screen.getByLabelText('Sort by');
    fireEvent.change(sortSelect, { target: { value: 'domain' } });
    
    expect(onSortChange).toHaveBeenCalledWith('domain');
  });
  
  test('highlights active filter tab', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="ghost"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    const ghostsTab = screen.getByText(/Ghosts/).closest('button');
    expect(ghostsTab).toHaveAttribute('aria-selected', 'true');
  });
});
