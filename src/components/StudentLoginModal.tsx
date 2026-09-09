import React from 'react';
import { ZaguanUnifiedAuthModal } from './ZaguanUnifiedAuthModal';

interface StudentLoginModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onOpenRegister?: (prefilledEmail?: string) => void;
  mode?: 'login' | 'register';
}

export const StudentLoginModal: React.FC<StudentLoginModalProps> = ({
  visible,
  onClose,
  onSuccess,
  mode = 'login',
}) => {
  return (
    <ZaguanUnifiedAuthModal
      visible={visible}
      onClose={onClose}
      initialMode={mode}
      onSuccess={onSuccess}
    />
  );
};
