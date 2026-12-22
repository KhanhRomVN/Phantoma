import type { ReactNode } from "react";
import { Modal as BaseModal, ModalBody, ModalFooter, ModalHeader } from "@renderer/components/ui/Modal";

type ModalProps = { title: string; onClose?: () => void; children?: ReactNode; foot?: ReactNode; lg?: boolean };

export const Modal = ({ title, onClose = () => {}, children, foot, lg }: ModalProps) => (
  <BaseModal isOpen onClose={onClose} className={lg ? "max-w-[860px]" : "max-w-[640px]"}>
    <div className="contents">
      <ModalHeader title={title} onClose={onClose} />
      <ModalBody>{children}</ModalBody>
      {foot && <ModalFooter className="items-center">{foot}</ModalFooter>}
    </div>
  </BaseModal>
);
