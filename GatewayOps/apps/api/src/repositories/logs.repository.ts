import { db } from '../config/database';
import { ApiLog } from '../types';
import { LogsQueryParams } from '../dto/logs.dto';
import { PaginationMeta } from '../dto/pagination.dto';

export class LogsRepository {
  async findAll(params: LogsQueryParams & { page: number; limit: number }) {
    const { page, limit, service, statusCode, from, to, search } = params;

    let query = db('api_logs')
      .leftJoin('services', 'api_logs.service_id', 'services.id')
      .select('api_logs.*', 'services.name as service_name');

    if (service) {
      const serviceRecord = await db('services').where('slug', service).first();
      if (serviceRecord) {
        query = query.where('api_logs.service_id', serviceRecord.id);
      }
    }

    if (statusCode) {
      const rangeStart = statusCode * 100;
      query = query
        .where('api_logs.status_code', '>=', rangeStart)
        .where('api_logs.status_code', '<', rangeStart + 100);
    }

    if (from && to) {
      const end = to.includes('T') ? to : `${to}T23:59:59.999Z`;
      query = query.whereBetween('api_logs.created_at', [from, end]);
    }

    if (search) {
      query = query.where('api_logs.endpoint', 'like', `%${search}%`);
    }

    const total = await db('api_logs')
      .leftJoin('services', 'api_logs.service_id', 'services.id')
      .modify((countQuery) => {
        if (service) {
          countQuery.where('services.slug', service);
        }
        if (statusCode) {
          const rangeStart = statusCode * 100;
          countQuery
            .where('api_logs.status_code', '>=', rangeStart)
            .where('api_logs.status_code', '<', rangeStart + 100);
        }
        if (from && to) {
          const end = to.includes('T') ? to : `${to}T23:59:59.999Z`;
          countQuery.whereBetween('api_logs.created_at', [from, end]);
        }
        if (search) {
          countQuery.where('api_logs.endpoint', 'like', `%${search}%`);
        }
      })
      .count('* as count')
      .first() as any;
    const offset = (page - 1) * limit;

    const logs = await query
      .orderBy('api_logs.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return {
      logs: logs as ApiLog[],
      meta: {
        page,
        limit,
        total: parseInt(total.count?.toString() || '0', 10),
        pages: Math.ceil(parseInt(total.count?.toString() || '0', 10) / limit),
      } as PaginationMeta,
    };
  }

  async findById(id: string): Promise<ApiLog | null> {
    return await db('api_logs').where('id', id).first();
  }
}
