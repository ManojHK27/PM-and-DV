import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Clean existing data
  await prisma.task.deleteMany()
  await prisma.sprint.deleteMany()
  await prisma.project.deleteMany()

  // 1. Create neutral workspace anchor for default project phases
  const workspaceProject = await prisma.project.create({
    data: {
      name: 'DevPulse',
      key: 'DEV',
      description: 'Default workspace container for project delivery phases.',
    },
  })

  console.log(`Created workspace container: ${workspaceProject.name} (${workspaceProject.key})`)

  // Dates for default project phases
  const now = new Date()
  const phase1Start = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000)
  const phase1End = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const phase2Start = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
  const phase2End = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)

  const phase3Start = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)
  const phase3End = new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000)

  // 2. Create Default Project Phases
  await prisma.sprint.create({
    data: {
      name: 'Phase 1 - Core Setup',
      status: 'COMPLETED',
      startDate: phase1Start,
      endDate: phase1End,
      projectId: workspaceProject.id,
    },
  })

  await prisma.sprint.create({
    data: {
      name: 'Phase 2 - Security & Features',
      status: 'COMPLETED',
      startDate: phase2Start,
      endDate: phase2End,
      projectId: workspaceProject.id,
    },
  })

  await prisma.sprint.create({
    data: {
      name: 'Phase 3 - Testing & Deployment',
      status: 'ACTIVE',
      startDate: phase3Start,
      endDate: phase3End,
      projectId: workspaceProject.id,
    },
  })

  console.log('Created 3 project phases cleanly (zero dummy project tasks).')
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
