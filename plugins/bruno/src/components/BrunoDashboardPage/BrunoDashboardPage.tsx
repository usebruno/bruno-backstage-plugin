import { Content, CreateButton } from '@backstage/core-components';
import { useRouteRef } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { Header } from '@backstage/ui';
import { addBrunoEntityRouteRef } from '../../routes';
import { brunoTranslationRef } from '../../translation';
import BrunoDashboardContent from './BrunoDashboardContent';

const BrunoDashboardPage: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const addBrunoEntityPage = useRouteRef(addBrunoEntityRouteRef);

  return (
    <>
      <Header
        title={t('dashboardPage.title')}
        customActions={
          <CreateButton
            title={t('dashboardPage.createButtonTitle')}
            to={addBrunoEntityPage()}
          />
        }
      />
      <Content>
        <BrunoDashboardContent />
      </Content>
    </>
  );
};

export default BrunoDashboardPage;
