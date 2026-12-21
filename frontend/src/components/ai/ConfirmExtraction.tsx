import { useTranslation } from 'react-i18next';
import Button from '@/components/ui/Button';
import Modal from '@/components/Modal';

// The same disclosure as the job lead card: no extraction starts without it.
export default function ConfirmExtraction({
  onConfirm,
  onClose,
}: {
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal onClose={onClose} label={t('Extract with AI')}>
      <div className="bg-secondary w-full max-w-lg rounded-lg p-6">
        <h2 className="text-primary mb-4 text-lg font-semibold">
          {t('Extract with AI')}
        </h2>
        <p className="text-fg1 mb-4">{t('ai.reviewDisclosure')}</p>
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5"
          >
            <i className="bi-x-lg icon-sm" aria-hidden="true" />
            {t('Cancel')}
          </Button>
          <Button
            variant="primary"
            type="button"
            onClick={() => {
              onClose();
              onConfirm();
            }}
            className="flex items-center gap-1.5"
          >
            <i className="bi-arrow-right icon-sm" aria-hidden="true" />
            {t('Extract with AI')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
