import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { formatDate } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { detailsOf, numberOf, pathOf, pillarOf, useKind, usePillars } from '../work/data'
import { Detail, ItemGate, NextItem, Tag, useItem, type FactRow } from '../work/Detail'
import { isFlagship, newestFirst, publishedOf, useTypeName } from './PublicationRow'

export default function PublicationPage() {
  const state = useItem('story')
  return <ItemGate state={state}>{(item) => <Publication key={item.id} item={item} />}</ItemGate>
}

export function Publication({ item }: { item: ContentItem }) {
  const words = useWords()
  const typeName = useTypeName()(detailsOf(item, 'story').kind)
  const pillars = usePillars()
  const publications = useKind('story')
  const pillar = pillarOf(item, pillars.items)
  const number = pillar ? numberOf(pillar) : null
  const facts: FactRow[] = [
    [
      words('publications.published'),
      <time key="date" dateTime={publishedOf(item)}>
        {formatDate(publishedOf(item))}
      </time>,
    ],
    [
      words('publications.pillar'),
      pillar && (
        <Link to={pathOf(pillar)} className="underline decoration-line underline-offset-4 transition-colors duration-300 hover:decoration-accent">
          {number !== null && `${number} `}
          {pillar.title}
        </Link>
      ),
    ],
    [words('item.where'), item.location],
    [
      words('item.category'),
      item.categories.length > 0 &&
        item.categories.map((category, i) => (
          <Fragment key={category.id}>
            {i > 0 && ', '}
            <Link to={`/publications?category=${category.slug}`} className="underline decoration-line underline-offset-4 transition-colors duration-300 hover:decoration-accent">
              {category.name}
            </Link>
          </Fragment>
        )),
    ],
  ]
  const kicker = (typeName || isFlagship(item)) && (
    <>
      {isFlagship(item) && <Tag>{words('publications.flagship')}</Tag>}
      {typeName && <span className="font-semibold">{typeName}</span>}
    </>
  )
  return (
    <>
      <Detail item={item} back={{ to: '/publications', label: words('publications.back') }} kicker={kicker} facts={facts} />
      <NextItem item={item} items={newestFirst(publications.items)} label={words('publications.next')} />
    </>
  )
}
