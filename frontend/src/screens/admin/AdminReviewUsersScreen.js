// Admin tab 2, Review Verification & Manage Users. Three sections, each an
// existing admin screen: student verification, shops waiting for approval,
// and all accounts. The section is in the URL (?section=users), so links and
// page reloads open the right one.
import PageHeader from '../../components/layout/PageHeader';
import SectionSwitch from '../../components/layout/SectionSwitch';
import AdminUsersScreen from './AdminUsersScreen';
import AdminVendorsScreen from './AdminVendorsScreen';
import AdminVerificationsScreen from './AdminVerificationsScreen';

const SECTIONS = [
  { value: 'students', label: 'Students' },
  { value: 'shops', label: 'Vendors' },
  { value: 'users', label: 'All users' },
];
const SUBTITLES = {
  students: 'Approve or reject student verification requests',
  shops: 'Approve or reject vendor shops. Open one to see its details',
  users: 'Search, view, suspend or reactivate accounts',
};

export default function AdminReviewUsersScreen({ navigation, route }) {
  const section = SUBTITLES[route.params?.section] ? route.params.section : 'students';
  const header = (
    <>
      <PageHeader title="Review Verification & Manage Users" subtitle={SUBTITLES[section]} />
      <SectionSwitch options={SECTIONS} value={section} onChange={(value) => navigation.setParams({ section: value })} />
    </>
  );

  if (section === 'users') return <AdminUsersScreen navigation={navigation} header={header} />;
  // key: this is a different list from the one in the "Shops & Deals" tab.
  if (section === 'shops') {
    return <AdminVendorsScreen key="requests" navigation={navigation} header={header} initialFilter="approval=pending" />;
  }
  return <AdminVerificationsScreen header={header} />;
}
