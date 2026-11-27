// ============================================================
// VoiceHire — Dedicated Accessible Language Selection Screen
// ============================================================

import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LanguageSelectorPanel } from '../components/voice/LanguageSwitcher';
import { useLanguage } from '../i18n/useLanguage.ts';

export function LanguageSelectionPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink-900 tracking-[-0.02em]">
            {t('lang.title')}
          </h1>
          <p className="text-sm text-ink-500 mt-1">{t('lang.subtitle')}</p>
        </div>

        <Button onClick={() => navigate('/')} size="md">
          {t('lang.continueBtn')}
          <ArrowRight size={16} className="ml-2" aria-hidden="true" />
        </Button>
      </div>

      <Card padding="lg">
        <LanguageSelectorPanel />
      </Card>
    </div>
  );
}
