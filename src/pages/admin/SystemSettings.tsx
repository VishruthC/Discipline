import React from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

export default function SystemSettings() {
  return (
    <div className="space-y-8 max-w-4xl animate-slide-up">
      <div className="border-b border-gray-200 dark:border-[#1e2c4a] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f1f5f9]">System Settings</h1>
        <p className="text-sm text-gray-500 dark:text-[#94a3b8] mt-1">Configure global application parameters.</p>
      </div>

      <div className="space-y-8">
        <section className="bg-white dark:bg-[#111a2e] border border-gray-200 dark:border-[#1e2c4a] rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 dark:text-[#f1f5f9] mb-6">Institution Details</h2>
          <div className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="instName">Institution Name</Label>
              <Input id="instName" defaultValue="University of Technology" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Discipline Office Email</Label>
              <Input id="contactEmail" type="email" defaultValue="discipline@university.edu" />
            </div>
            <Button className="mt-4">Save Changes</Button>
          </div>
        </section>

        <section className="bg-white dark:bg-[#111a2e] border border-gray-200 dark:border-[#1e2c4a] rounded-lg p-6">
          <h2 className="text-lg font-medium text-gray-900 dark:text-[#f1f5f9] mb-6">Workflow Timelines</h2>
          <div className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="studentDays">Days for Student Response</Label>
              <div className="flex items-center gap-3">
                <Input id="studentDays" type="number" defaultValue="5" className="w-24" />
                <span className="text-sm text-gray-500 dark:text-[#94a3b8]">business days</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="committeeDays">Days for Committee Review</Label>
              <div className="flex items-center gap-3">
                <Input id="committeeDays" type="number" defaultValue="14" className="w-24" />
                <span className="text-sm text-gray-500 dark:text-[#94a3b8]">business days</span>
              </div>
            </div>
            <Button className="mt-4">Update Timelines</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
