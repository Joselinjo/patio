import React from 'react';
import { ZaguanUnifiedAuthModal } from './ZaguanUnifiedAuthModal';

interface ZaguanAuthModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ZaguanAuthModal: React.FC<ZaguanAuthModalProps> = ({ visible, onClose }) => {
  return (
    <ZaguanUnifiedAuthModal
      visible={visible}
      onClose={onClose}
      initialMode="login"
    />
  );
};
