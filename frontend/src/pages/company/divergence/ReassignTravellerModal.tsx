import { useState } from 'react'
import { Modal, Button, Select } from '../../../components/ui'
import type {
  DivergenceTraveller,
  DivergenceSubgroup,
} from '../../../types/divergence'

interface ReassignTravellerModalProps {
  isOpen: boolean
  onClose: () => void
  traveller: DivergenceTraveller | null
  subgroups: DivergenceSubgroup[]
  onConfirmReassign: (travellerId: string, targetSubgroupId: string) => void
  isLoading?: boolean
}

interface ReassignFormProps {
  traveller: DivergenceTraveller
  subgroups: DivergenceSubgroup[]
  onClose: () => void
  onConfirmReassign: (travellerId: string, targetSubgroupId: string) => void
  isLoading?: boolean
}

function ReassignForm({
  traveller,
  subgroups,
  onClose,
  onConfirmReassign,
  isLoading = false,
}: ReassignFormProps) {
  const currentGroup = subgroups.find((g) => g.subgroup_id === traveller.subgroup_id)
  const otherGroups = subgroups.filter((g) => g.subgroup_id !== traveller.subgroup_id)

  const [targetSubgroupId, setTargetSubgroupId] = useState<string>(
    otherGroups[0]?.subgroup_id || ''
  )

  const handleConfirm = () => {
    if (!targetSubgroupId) return
    onConfirmReassign(traveller.traveller_id, targetSubgroupId)
    onClose()
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">{traveller.name}</h4>
            <p className="text-xs text-slate-500 font-mono mt-0.5">ID: {traveller.traveller_id}</p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs"
            style={{ backgroundColor: currentGroup?.color || '#334155' }}
          >
            Current: {currentGroup?.name}
          </span>
        </div>

        <p className="mt-2.5 text-xs text-slate-600">
          <strong>Contact:</strong> {traveller.phone}
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
          Select New Subgroup:
        </label>
        <Select
          options={otherGroups.map((g) => ({
            value: g.subgroup_id,
            label: `${g.name} (${g.activity.name} • ${g.traveller_ids.length} members)`,
          }))}
          value={targetSubgroupId}
          onChange={(e) => setTargetSubgroupId(e.target.value)}
        />
        <p className="text-[11px] text-slate-400">
          * Note: Reassigning automatically removes {traveller.name} from {currentGroup?.name}.
          Travellers are strictly unique per subgroup.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
        <Button variant="ghost" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleConfirm}
          loading={isLoading}
          className="font-bold text-xs"
        >
          Confirm Reassignment
        </Button>
      </div>
    </div>
  )
}

export default function ReassignTravellerModal({
  isOpen,
  onClose,
  traveller,
  subgroups,
  onConfirmReassign,
  isLoading = false,
}: ReassignTravellerModalProps) {
  if (!isOpen || !traveller) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reassign Traveller Subgroup"
      className="max-w-md"
    >
      <ReassignForm
        key={traveller.traveller_id}
        traveller={traveller}
        subgroups={subgroups}
        onClose={onClose}
        onConfirmReassign={onConfirmReassign}
        isLoading={isLoading}
      />
    </Modal>
  )
}
