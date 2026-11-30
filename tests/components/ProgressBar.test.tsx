import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProgressBar } from '@/components/shared/ProgressBar';

describe('ProgressBar', () => {
  test('shows correct progress percentage', () => {
    render(<ProgressBar checked={50} total={100} checking={true} />);
    
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '50');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    expect(progressbar).toHaveAttribute('aria-valuemin', '0');
  });
  
  test('displays checked/total text', () => {
    render(<ProgressBar checked={25} total={80} checking={false} />);
    
    expect(screen.getByText('25 of 80 links checked')).toBeInTheDocument();
  });
  
  test('shows ghost emoji when checking', () => {
    const { container } = render(<ProgressBar checked={10} total={50} checking={true} />);
    
    expect(container.textContent).toContain('👻');
  });
  
  test('shows tombstone emoji when not checking', () => {
    const { container } = render(<ProgressBar checked={50} total={50} checking={false} />);
    
    expect(container.textContent).toContain('🪦');
  });
  
  test('handles zero total gracefully', () => {
    render(<ProgressBar checked={0} total={0} checking={false} />);
    
    expect(screen.getByText('0 of 0 links checked')).toBeInTheDocument();
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '0');
  });
  
  test('calculates percentage correctly', () => {
    const { rerender } = render(<ProgressBar checked={33} total={100} checking={true} />);
    
    // 33/100 = 33%
    const progressbar = screen.getByRole('progressbar');
    const bar = progressbar.querySelector('.ectoplasm');
    expect(bar).toHaveStyle({ width: '33%' });
    
    // Update to 67/100 = 67%
    rerender(<ProgressBar checked={67} total={100} checking={true} />);
    expect(bar).toHaveStyle({ width: '67%' });
  });
});
