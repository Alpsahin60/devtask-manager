'use client';

import { useTheme } from '@/hooks/useTheme';
import { IconButton } from './Button';
import { Icon } from './Icon';

export const ThemeToggle = () => {
  const { theme, toggle } = useTheme();
  return (
    <IconButton label={theme === 'dark' ? 'Helle Ansicht' : 'Dunkle Ansicht'} onClick={toggle}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </IconButton>
  );
};
