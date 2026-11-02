import {
  Content,
  ContentHeader,
  CreateButton,
  PageWithHeader,
} from '@backstage/core-components';
import { useRouteRef } from '@backstage/core-plugin-api';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { addBrunoEntityRouteRef } from '../../routes';
import { brunoTranslationRef } from '../../translation';
import BrunoDashboardContent from './BrunoDashboardContent';

const LegacyBrunoDashboardPage: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const addBrunoEntityPage = useRouteRef(addBrunoEntityRouteRef);

  return (
    <PageWithHeader themeId="home" title={t('dashboardPage.title')}>
      <Content>
        <ContentHeader title="">
          <CreateButton
            title={t('dashboardPage.createButtonTitle')}
            to={addBrunoEntityPage()}
          />
        </ContentHeader>
        <BrunoDashboardContent />
      </Content>
    </PageWithHeader>
  );
};

export default LegacyBrunoDashboardPage;
