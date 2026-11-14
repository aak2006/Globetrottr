/**
 * DEMO CONTACTS: placeholder names and numbers, not real people.
 * Approved coordinator details will replace these when available.
 * Shown with a "Demo contacts" label wherever they appear.
 */
export interface CoordinatorContact {
  name: string
  role: string
  phone: string
}

export const demoCoordinators: CoordinatorContact[] = [
  { name: 'Vikram Joshi', role: 'Lead Field Coordinator', phone: '+919876543210' },
  { name: 'Sonia Rao', role: 'Health & Logistics Guide', phone: '+919876543211' },
]
