/**
 * Verification payload suite corresponding to security_spec.md ("Dirty Dozen").
 * Designed for @firebase/rules-unit-testing against Firestore Emulator.
 */
export interface SecurityTestCase {
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    name: '01. Reject shadow isAdmin field on user creation',
    collection: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'userA', displayName: 'User A', area: 'Newton', isAdmin: true },
  },
  {
    name: '02. Reject self-approved provider creation',
    collection: 'providers/provNew',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerUid: 'userA', approvalStatus: 'approved' },
  },
  {
    name: '03. Reject provider creation with spoofed ownerUid',
    collection: 'providers/provSpoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerUid: 'userB', approvalStatus: 'pending' },
  },
  {
    name: '04. Reject cross-user private PII read',
    collection: 'users/userB/private/info',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05. Reject unscoped list query on requests',
    collection: 'requests',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06. Reject review creation when request status is not customer_confirmed',
    collection: 'reviews/revForge',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { requestId: 'reqSent', rating: 5, comment: 'Fake review' },
  },
  {
    name: '07. Reject duplicate review on already-reviewed request',
    collection: 'reviews/revDup',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { requestId: 'reqAlreadyReviewed', rating: 5, comment: 'Second review' },
  },
  {
    name: '08. Reject review deletion by provider',
    collection: 'reviews/rev1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09. Reject review rating/comment edit by provider',
    collection: 'reviews/rev1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { rating: 5, comment: 'Edited by provider' },
  },
  {
    name: '10. Reject skipping request state from sent to customer_confirmed',
    collection: 'requests/reqSent',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'customer_confirmed' },
  },
  {
    name: '11. Reject oversized description / invalid ID poisoning',
    collection: 'providers/invalid$id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { description: 'x'.repeat(5000) },
  },
  {
    name: '12. Reject unverified email admin spoof',
    collection: 'categories/newCat',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'newCat', name: 'Hacked' },
  },
  {
    name: '13. Reject non-participant message injection into another user conversation',
    collection: 'conversations/convAB/messages/msg1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'msg1', senderUid: 'userC', senderName: 'Intruder', text: 'Hi' },
  },
  {
    name: '14. Reject non-admin resolution of a listing flag',
    collection: 'listingFlags/flag1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'dismissed' },
  },
  {
    name: '15. Reject unscoped payment history read by non-admin',
    collection: 'payments',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '16. Reject banLocks collection list enumeration',
    collection: 'banLocks',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '17. Reject non-admin ban creation and self-reinstatement appeal update',
    collection: 'banAppeals/appeal1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'reinstated' },
  },
  {
    name: '18. Reject overflow priceListFiles write by non-owner',
    collection: 'providers/provOwner/priceListFiles/file1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'file1', name: 'spoof.pdf', sortOrder: 0 },
  },
  {
    name: '19. Reject unknown or oversized keys inside product specs map',
    collection: 'products/prodInvalidSpecs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      id: 'prodInvalidSpecs',
      sellerUid: 'userA',
      specs: { arbitraryKey: 'evil', vehicleYear: 9999, externalUrl: 'x'.repeat(500) },
    },
  },
];

